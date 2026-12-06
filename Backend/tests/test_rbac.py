from datetime import date, timedelta
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool
from starlette.requests import Request

from app.core.rbac import (
    DEMO_ROLES,
    authorize_request,
    get_current_principal,
    principal_for_user,
    role_catalog,
    scoped_batches,
    scoped_trainer_ids,
)
from app.core.security import decode_access_token, hash_password, issue_access_token
from app.database import Base
from app.models import Batch, Task, Trainer, User, WorkspaceNote
from app.services.excel_generator import build_document_workbook
from app.services.summary_generator import generate_summary
from app.routers.auth import (
    AccessDecision,
    LoginRequest,
    SignupRequest,
    _require_access_approver,
    decide_access_request,
    login,
    router as auth_router,
    signup,
)
from app.routers.tasks import (
    TaskCreate,
    TaskUpdate,
    _team_assignees,
    create_task,
    list_task_categories,
    list_tasks,
    update_task,
)
from app.routers.workspace import list_notes
from app.routers.support import TicketCreate, TicketUpdate, create_ticket, list_tickets, update_ticket


def request_for(method: str, path: str) -> Request:
    return Request({
        "type": "http",
        "http_version": "1.1",
        "method": method,
        "scheme": "http",
        "path": path,
        "raw_path": path.encode("ascii"),
        "query_string": b"",
        "headers": [],
        "server": ("testserver", 80),
        "client": ("testclient", 1),
    })


class RBACTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(bind=self.engine)
        self.db = Session(self.engine)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def make_user(self, designation, department="Training", email=None):
        user = User(
            full_name=f"Test {designation}",
            email=email or f"{designation.lower().replace(' ', '.')}@example.test",
            password_hash=hash_password("test-password-123"),
            designation=designation,
            department=department,
            status="active",
        )
        self.db.add(user)
        self.db.commit()
        return user

    def test_role_catalog_contains_the_four_hierarchy_tiers(self):
        catalog = role_catalog()
        self.assertEqual(len(catalog), 11)
        self.assertEqual(
            {item["tier"] for item in catalog},
            {
                "Top Leadership (C-Suite)",
                "Department Heads",
                "Management",
                "Training Faculty (Delivery)",
            },
        )

    def test_training_faculty_have_no_leadership_or_team_admin_modules(self):
        faculty_roles = {"Lead Trainer", "Sr. Trainer", "Trainer"}
        expected = {
            "overview", "batches", "attendance", "attendance_write", "assessments",
            "workspace", "integrations", "ai_reports", "assigned_tasks",
        }
        restricted = {
            "executive_roi", "vertical_analytics", "attrition_analytics",
            "access_approvals", "analytics", "team_sla", "discipline_logs",
            "activity_logs", "work_allocation",
        }
        for role in faculty_roles:
            config = DEMO_ROLES[role]
            self.assertEqual(config["tier"], "Training Faculty (Delivery)")
            self.assertEqual(set(config["modules"]), expected)
            self.assertFalse(restricted.intersection(config["modules"]))
        for role in {"CEO", "VP"}:
            self.assertEqual(DEMO_ROLES[role]["tier"], "Top Leadership (C-Suite)")
            self.assertIn("executive_roi", DEMO_ROLES[role]["modules"])
            self.assertIn("access_approvals", DEMO_ROLES[role]["modules"])
            self.assertIn("work_allocation", DEMO_ROLES[role]["modules"])
        for role, config in DEMO_ROLES.items():
            if role not in {"CEO", "VP"}:
                self.assertFalse({"executive_roi", "access_approvals"}.intersection(config["modules"]))

    def test_only_top_leadership_can_open_approval_and_company_roi_apis(self):
        for designation in ("CEO", "VP"):
            principal = principal_for_user(self.make_user(designation))
            self.assertEqual(
                authorize_request(request_for("POST", "/api/tasks"), principal)["role"],
                designation,
            )
            with self.assertRaises(HTTPException) as candidate_allocation_error:
                authorize_request(request_for("POST", "/api/batches/1/allocate/1"), principal)
            self.assertEqual(candidate_allocation_error.exception.status_code, 403)
            _require_access_approver(principal)
            self.assertEqual(
                authorize_request(request_for("GET", "/api/analytics/executive-roi"), principal)["role"],
                designation,
            )
        trainer = principal_for_user(self.make_user("Trainer"))
        with self.assertRaises(HTTPException) as approval_error:
            _require_access_approver(trainer)
        self.assertEqual(approval_error.exception.status_code, 403)
        with self.assertRaises(HTTPException) as roi_error:
            authorize_request(request_for("GET", "/api/analytics/executive-roi"), trainer)
        self.assertEqual(roi_error.exception.status_code, 403)
        self.assertEqual(authorize_request(request_for("GET", "/api/tasks"), trainer)["role"], "Trainer")
        with self.assertRaises(HTTPException) as assignees_error:
            authorize_request(request_for("GET", "/api/tasks/assignees"), trainer)
        self.assertEqual(assignees_error.exception.status_code, 403)
        with self.assertRaises(HTTPException) as categories_error:
            authorize_request(request_for("GET", "/api/tasks/categories"), trainer)
        self.assertEqual(categories_error.exception.status_code, 403)
        with self.assertRaises(HTTPException) as allocate_error:
            create_task(
                TaskCreate(title="Trainer cannot delegate", assignee_user_id=1),
                self.db,
                trainer,
            )
        self.assertEqual(allocate_error.exception.status_code, 403)

    def test_authenticated_role_switch_route_is_not_registered(self):
        self.assertFalse(any(
            route.path == "/api/auth/switch" and "POST" in route.methods
            for route in auth_router.routes
        ))

    def test_department_heads_and_managers_only_see_chain_and_department_assignees(self):
        trainer = Trainer(
            name="Delivery Trainer",
            email="delivery@example.test",
            department="Non-Voice Training",
        )
        self.db.add(trainer)
        self.db.flush()
        manager = self.make_user("Training Manager", "Non-Voice Training")
        faculty = self.make_user("Trainer", "Non-Voice Training", "delivery.user@example.test")
        faculty.trainer_id = trainer.id
        head = self.make_user("Operation Head", "Non-Voice Training")
        training_head = self.make_user("Training Head", "Training")
        self.db.commit()

        assignee_ids = {user.id for user in _team_assignees(self.db, principal_for_user(head))}
        self.assertEqual(assignee_ids, {manager.id, training_head.id})

        manager_assignee_ids = {
            user.id for user in _team_assignees(self.db, principal_for_user(manager))
        }
        self.assertEqual(manager_assignee_ids, {faculty.id})

        with self.assertRaises(HTTPException) as denied:
            create_task(
                TaskCreate(title="Out-of-chain assignment", assignee_user_id=faculty.id),
                self.db,
                principal_for_user(head),
            )
        self.assertEqual(denied.exception.status_code, 403)

    def test_work_allocation_chain_and_department_filters_for_each_role(self):
        def add_user(role, department):
            email = f"allocation.{self.db.query(User).count()}@example.test"
            user = self.make_user(role, department, email)
            if role in {"Lead Trainer", "Sr. Trainer", "Trainer"}:
                trainer = Trainer(
                    name=f"{role} {department}",
                    email=f"trainer.{self.db.query(Trainer).count()}@example.test",
                    department=department,
                )
                self.db.add(trainer)
                self.db.flush()
                user.trainer_id = trainer.id
                self.db.commit()
            return user

        ceo = add_user("CEO", "Top Leadership (C-Suite)")
        vp = add_user("VP", "Top Leadership (C-Suite)")
        operation_head = add_user("Operation Head", "Non-Voice Training")
        hr_head = add_user("HR Head", "Human Resources")
        quality_head = add_user("Quality Head", "Quality & Process")
        training_head = add_user("Training Head", "Training")
        manager_voice = add_user("Training Manager", "Voice Training")
        manager_non_voice = add_user("Training Manager", "Non-Voice Training")
        manager_quality = add_user("Training Manager", "Quality & Process")
        manager_other = add_user("Training Manager", "Operations")
        am_voice = add_user("Training AM", "Voice Training")
        am_non_voice = add_user("Training AM", "Non-Voice Training")
        lead_voice = add_user("Lead Trainer", "Voice Training")
        senior_voice = add_user("Sr. Trainer", "Voice Training")
        lead_non_voice = add_user("Lead Trainer", "Non-Voice Training")
        senior_non_voice = add_user("Sr. Trainer", "Non-Voice Training")
        lead_quality = add_user("Lead Trainer", "Quality & Process")
        trainer_voice = add_user("Trainer", "Voice Training")
        trainer_non_voice = add_user("Trainer", "Non-Voice Training")

        expected = [
            (ceo, {vp.id}),
            (vp, {operation_head.id, hr_head.id, quality_head.id, training_head.id}),
            (hr_head, {training_head.id}),
            (operation_head, {training_head.id, manager_non_voice.id}),
            (quality_head, {manager_quality.id, lead_quality.id}),
            (training_head, {manager_voice.id, manager_non_voice.id, am_voice.id, am_non_voice.id}),
            (manager_voice, {am_voice.id, lead_voice.id, senior_voice.id, trainer_voice.id}),
            (am_non_voice, {lead_non_voice.id, senior_non_voice.id, trainer_non_voice.id}),
            (lead_voice, {trainer_voice.id}),
            (senior_voice, {trainer_voice.id}),
            (trainer_voice, set()),
        ]
        for assigner, expected_ids in expected:
            with self.subTest(assigner=assigner.designation, department=assigner.department):
                actual_ids = {
                    user.id
                    for user in _team_assignees(self.db, principal_for_user(assigner))
                }
                self.assertEqual(actual_ids, expected_ids)
        training_head_assignees = {
            user.id
            for user in _team_assignees(self.db, principal_for_user(training_head))
        }
        self.assertNotIn(manager_other.id, training_head_assignees)

        created = create_task(
            TaskCreate(
                title="Review strategic target",
                category="Strategic Initiative",
                assignee_user_id=vp.id,
            ),
            self.db,
            principal_for_user(ceo),
        )
        self.assertEqual(created["category"], "Strategic Initiative")
        self.assertEqual(
            list_task_categories(principal_for_user(hr_head)),
            ["Candidate Batch Handover", "General Task"],
        )
        with self.assertRaises(HTTPException) as category_error:
            create_task(
                TaskCreate(
                    title="Misclassified handover",
                    category="Quality Audit & Certification",
                    assignee_user_id=training_head.id,
                ),
                self.db,
                principal_for_user(hr_head),
            )
        self.assertEqual(category_error.exception.status_code, 422)

    def test_assigned_and_delegated_views_and_batch_target_is_separate(self):
        trainer = Trainer(
            name="Assigned Trainer",
            email="assigned@example.test",
            department="Non-Voice Training",
        )
        self.db.add(trainer)
        self.db.flush()
        batch = Batch(
            name="Target Assignment Batch",
            trainer_id=trainer.id,
            start_date=date.today(),
            end_date=date.today() + timedelta(days=14),
            target_headcount=20,
        )
        manager = self.make_user("Training AM", "Non-Voice Training")
        faculty = self.make_user("Trainer", "Non-Voice Training", "assigned.user@example.test")
        faculty.trainer_id = trainer.id
        self.db.add(batch)
        self.db.commit()

        created = create_task(
            TaskCreate(
                title="Reach assigned headcount",
                task_type="batch_target",
                assignee_user_id=faculty.id,
                batch_id=batch.id,
                target_value=30,
            ),
            self.db,
            principal_for_user(manager),
        )
        self.assertEqual(created["target_value"], 30)
        self.assertEqual(batch.target_headcount, 20)
        other_manager = self.make_user(
            "Training Manager",
            "Non-Voice Training",
            "other.manager@example.test",
        )
        self.db.add(Task(
            title="Another manager's task",
            description="Must not appear in delegated-by-me.",
            assignee_user_id=faculty.id,
            created_by_user_id=other_manager.id,
        ))
        self.db.commit()
        self.assertEqual(len(list_tasks("delegated", self.db, principal_for_user(manager))), 1)
        self.assertEqual(len(list_tasks("assigned", self.db, principal_for_user(faculty))), 1)

        updated = update_task(
            created["id"],
            TaskUpdate(status="in_progress"),
            self.db,
            principal_for_user(faculty),
        )
        self.assertEqual(updated["status"], "in_progress")
        self.assertEqual(self.db.get(Task, created["id"]).status, "in_progress")
        completed = update_task(
            created["id"],
            TaskUpdate(status="completed"),
            self.db,
            principal_for_user(faculty),
        )
        self.assertEqual(completed["status"], "completed")
        self.assertEqual(self.db.get(Task, created["id"]).status, "done")

    def test_local_summary_and_document_export_have_usable_output(self):
        with patch("app.services.summary_generator.OPENAI_API_KEY", ""):
            summary, engine = generate_summary(
                "Weekly delivery",
                "Attendance is 95%. Assessment performance is improving.",
            )
        self.assertEqual(engine, "local")
        self.assertIn("Attendance is 95%.", summary)

        workbook = build_document_workbook("Private note", "First line\n=1+1")
        from openpyxl import load_workbook
        sheet = load_workbook(workbook, read_only=True).active
        self.assertEqual(sheet["B1"].value, "Private note")
        self.assertEqual(sheet["B3"].value, "First line")
        self.assertEqual(sheet["B4"].value, "'=1+1")

    def test_training_faculty_batch_scope_is_limited_to_linked_trainer(self):
        trainers = [
            Trainer(name="Faculty One", email="faculty1@example.test", department="Voice Training"),
            Trainer(name="Faculty Two", email="faculty2@example.test", department="Voice Training"),
        ]
        self.db.add_all(trainers)
        self.db.flush()
        today = date.today()
        batches = [
            Batch(
                name="Faculty Batch One",
                trainer_id=trainers[0].id,
                start_date=today,
                end_date=today + timedelta(days=7),
            ),
            Batch(
                name="Faculty Batch Two",
                trainer_id=trainers[1].id,
                start_date=today,
                end_date=today + timedelta(days=7),
            ),
        ]
        self.db.add_all(batches)
        faculty = self.make_user("Trainer", email="faculty1.user@example.test")
        faculty.trainer_id = trainers[0].id
        self.db.commit()
        visible = scoped_batches(self.db, principal_for_user(faculty)).all()
        self.assertEqual([batch.name for batch in visible], ["Faculty Batch One"])

    def test_token_resolves_role_from_active_database_user(self):
        user = self.make_user("Trainer")
        token = issue_access_token(user.id, user.email, user.designation, user.full_name)
        principal = get_current_principal(
            HTTPAuthorizationCredentials(scheme="Bearer", credentials=token),
            self.db,
        )
        self.assertEqual(principal["role"], "Trainer")
        self.assertEqual(principal["scope"], "trainer")
        with self.assertRaises(HTTPException) as error:
            get_current_principal(
                HTTPAuthorizationCredentials(scheme="Bearer", credentials=f"{token}x"),
                self.db,
            )
        self.assertEqual(error.exception.status_code, 401)

    def test_token_identity_matches_user_when_sqlite_id_differs(self):
        user = self.make_user("Trainer", email="trainer@example.test")
        token = issue_access_token(
            user.id + 100, user.email, user.designation, user.full_name
        )

        principal = get_current_principal(
            HTTPAuthorizationCredentials(scheme="Bearer", credentials=token),
            self.db,
        )

        self.assertEqual(principal["email"], user.email)
        self.assertEqual(principal["role"], user.designation)
        self.assertEqual(
            decode_access_token(token)["full_name"],
            user.full_name,
        )

    def test_cold_start_seeds_demo_users_before_login_and_authenticated_requests(self):
        from app import database, main, seed
        from app.main import app

        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False)
        try:
            with (
                patch.object(database, "engine", engine),
                patch.object(database, "SessionLocal", session_factory),
                patch.object(main, "engine", engine),
                patch.object(seed, "engine", engine),
                patch.object(seed, "SessionLocal", session_factory),
                patch.object(
                    main,
                    "initialize_database",
                    wraps=main.initialize_database,
                ) as initialize_database,
            ):
                with TestClient(app) as client:
                    login_response = client.post(
                        "/api/auth/demo-login",
                        json={"role": "CEO"},
                    )
                    self.assertEqual(login_response.status_code, 200)
                    token = login_response.json()["access_token"]

                    current_response = client.get(
                        "/api/auth/me",
                        headers={"Authorization": f"Bearer {token}"},
                    )

                self.assertEqual(current_response.status_code, 200)
                self.assertEqual(
                    current_response.json()["email"],
                    DEMO_ROLES["CEO"]["email"],
                )
                self.assertEqual(initialize_database.call_count, 3)
        finally:
            engine.dispose()

    def test_department_scope_resolves_only_assigned_trainers(self):
        self.db.add_all([
            Trainer(name="Voice", email="voice@example.test", department="Voice Training"),
            Trainer(name="Non-voice", email="nonvoice@example.test", department="Non-Voice Training"),
        ])
        manager = self.make_user("Training Manager", "Voice Training")
        self.db.commit()
        expected = [
            trainer.id for trainer in self.db.query(Trainer).all()
            if trainer.department == "Voice Training"
        ]
        self.assertEqual(scoped_trainer_ids(self.db, principal_for_user(manager)), expected)

    def test_api_module_and_write_permissions_are_enforced(self):
        trainer = principal_for_user(self.make_user("Trainer"))
        self.assertEqual(
            authorize_request(request_for("GET", "/api/candidates"), trainer)["role"],
            "Trainer",
        )
        with self.assertRaises(HTTPException) as denied:
            authorize_request(request_for("POST", "/api/candidates"), trainer)
        self.assertEqual(denied.exception.status_code, 403)

        ceo = principal_for_user(self.make_user("CEO"))
        with self.assertRaises(HTTPException) as read_only:
            authorize_request(request_for("POST", "/api/candidates"), ceo)
        self.assertEqual(read_only.exception.status_code, 403)

        hr_head = principal_for_user(self.make_user("HR Head", "Human Resources"))
        self.assertEqual(
            authorize_request(request_for("POST", "/api/candidates"), hr_head)["role"],
            "HR Head",
        )

    def test_private_notes_are_filtered_by_owner(self):
        first = self.make_user("Trainer", email="first@example.test")
        second = self.make_user("Trainer", email="second@example.test")
        self.db.add_all([
            WorkspaceNote(user_id=first.id, title="Private", content="First user content"),
            WorkspaceNote(user_id=second.id, title="Private", content="Second user content"),
        ])
        self.db.commit()
        notes = list_notes(self.db, principal_for_user(first))
        self.assertEqual(len(notes), 1)
        self.assertEqual(notes[0]["content"], "First user content")

    def test_support_tickets_are_owner_scoped_and_leadership_can_resolve(self):
        first = self.make_user("Trainer", email="support.first@example.test")
        second = self.make_user("Training Manager", email="support.second@example.test")
        ceo = self.make_user("CEO", email="support.ceo@example.test")
        first_principal = principal_for_user(first)
        second_principal = principal_for_user(second)
        ceo_principal = principal_for_user(ceo)

        first_ticket = create_ticket(
            TicketCreate(
                category="Bug/Lacking",
                priority="High",
                description="The attendance report fails to load for my batch.",
            ),
            self.db,
            first_principal,
        )
        second_ticket = create_ticket(
            TicketCreate(
                category="Feature Suggestion",
                priority="Low",
                description="Add a weekly trainer summary export.",
            ),
            self.db,
            second_principal,
        )

        self.assertEqual(first_ticket["ticket_code"], "TP-101")
        self.assertEqual(first_ticket["status"], "Open")
        self.assertEqual(first_ticket["user_name"], first.full_name)
        self.assertEqual(first_ticket["designation"], "Trainer")
        self.assertEqual(
            authorize_request(request_for("GET", "/api/support/tickets"), first_principal)["role"],
            "Trainer",
        )
        self.assertEqual([item["id"] for item in list_tickets(self.db, first_principal)], [first_ticket["id"]])
        self.assertEqual(
            {item["id"] for item in list_tickets(self.db, ceo_principal)},
            {first_ticket["id"], second_ticket["id"]},
        )

        with self.assertRaises(HTTPException) as denied:
            update_ticket(
                first_ticket["id"],
                TicketUpdate(status="Resolved", resolution_notes="Fixed."),
                self.db,
                first_principal,
            )
        self.assertEqual(denied.exception.status_code, 403)

        resolved = update_ticket(
            first_ticket["id"],
            TicketUpdate(status="Resolved", resolution_notes="The report query was corrected."),
            self.db,
            ceo_principal,
        )
        self.assertEqual(resolved["status"], "Resolved")
        self.assertEqual(resolved["resolution_notes"], "The report query was corrected.")
        own_ticket = list_tickets(self.db, first_principal)[0]
        self.assertEqual(own_ticket["resolution_notes"], "The report query was corrected.")

    def test_support_admin_flag_grants_queue_access_without_self_service_escalation(self):
        owner = self.make_user("Trainer", email="support.owner@example.test")
        admin = self.make_user("Trainer", email="support.admin@example.test")
        admin.is_admin = True
        self.db.commit()
        owner_principal = principal_for_user(owner)
        admin_principal = principal_for_user(admin)

        ticket = create_ticket(
            TicketCreate(
                category="Access Issue",
                priority="Medium",
                description="I cannot open the attendance workspace.",
            ),
            self.db,
            owner_principal,
        )
        self.assertEqual(len(list_tickets(self.db, admin_principal)), 1)
        self.assertEqual(
            authorize_request(request_for("PATCH", f"/api/support/tickets/{ticket['id']}"), admin_principal)["role"],
            "Trainer",
        )
        with self.assertRaises(HTTPException) as denied:
            authorize_request(request_for("PATCH", f"/api/support/tickets/{ticket['id']}"), owner_principal)
        self.assertEqual(denied.exception.status_code, 403)
        self.assertEqual(len(list_tickets(self.db, owner_principal)), 1)

    def test_signup_waits_for_executive_approval_and_trainer_link(self):
        result = signup(SignupRequest(
            full_name="New Trainer",
            email="new.trainer@example.test",
            password="secure-password-123",
            designation="Trainer",
            department="Voice Training",
        ), self.db)
        self.assertEqual(result["status"], "pending")
        user = self.db.query(User).filter_by(email="new.trainer@example.test").one()
        with self.assertRaises(HTTPException) as pending:
            login(LoginRequest(email=user.email, password="secure-password-123"), self.db)
        self.assertEqual(pending.exception.status_code, 403)

        trainer = Trainer(name="New Trainer", email="trainer@example.test", department="Voice Training")
        executive = self.make_user("CEO", "Top Leadership (C-Suite)")
        self.db.add(trainer)
        self.db.commit()
        result = decide_access_request(
            user.id,
            "approve",
            AccessDecision(trainer_id=trainer.id),
            self.db,
            principal_for_user(executive),
        )
        self.assertEqual(result["status"], "active")
        self.assertEqual(user.trainer_id, trainer.id)
        self.assertTrue(login(LoginRequest(email=user.email, password="secure-password-123"), self.db)["access_token"])


if __name__ == "__main__":
    unittest.main()
