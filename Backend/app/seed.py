from datetime import date, timedelta
import secrets
from app.database import Base, engine, SessionLocal
from app.models import Trainer, Batch, Candidate, Attendance, Assessment, ActivityLog, User

def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Trainer).count():
            return
        trainers = [
            Trainer(name="Priya Sharma", email="priya.sharma@omnitrain.demo", department="Voice Training"),
            Trainer(name="Rahul Mehta", email="rahul.mehta@omnitrain.demo", department="Non-Voice Training"),
            Trainer(name="Sneha Patil", email="sneha.patil@omnitrain.demo", department="Quality & Process")
        ]
        db.add_all(trainers)
        db.flush()
        today = date.today()
        batches = [
            Batch(name="Batch A", process_name="US Banking Voice", trainer_id=trainers[0].id,
                  start_date=today-timedelta(days=12), end_date=today+timedelta(days=8), target_headcount=20),
            Batch(name="Batch B", process_name="E-commerce Support", trainer_id=trainers[1].id,
                  start_date=today-timedelta(days=8), end_date=today+timedelta(days=12), target_headcount=18),
            Batch(name="Batch C", process_name="Insurance Claims", trainer_id=trainers[2].id,
                  start_date=today-timedelta(days=5), end_date=today+timedelta(days=15), target_headcount=15)
        ]
        db.add_all(batches)
        db.flush()
        names = [
            ("Aarav Kulkarni","Fresher"),("Isha Deshmukh","Fresher"),("Rohan Shah","Experienced"),
            ("Ananya Joshi","Fresher"),("Kabir Khan","Experienced"),("Meera Nair","Fresher"),
            ("Aditya Rao","Fresher"),("Sana Sheikh","Experienced"),("Neha Pawar","Fresher"),
            ("Vikram Singh","Experienced"),("Pooja More","Fresher"),("Dev Malhotra","Fresher"),
            ("Kavya Iyer","Experienced"),("Arjun Das","Fresher"),("Tara Menon","Fresher")
        ]
        candidates = []
        for i, (name, exp) in enumerate(names):
            batch = batches[i % 3]
            candidates.append(Candidate(employee_code=f"OT360-{1001+i}", name=name,
                email=f"{name.lower().replace(' ','.')}@candidate.demo", experience_type=exp,
                previous_experience_years=1.5 if exp == "Experienced" else 0,
                hr_status="handed_over", handover_date=today-timedelta(days=14),
                joining_date=today-timedelta(days=12), batch_id=batch.id))
        db.add_all(candidates)
        db.flush()
        for candidate in candidates:
            batch = db.get(Batch, candidate.batch_id)
            for day_offset in range(1, 11):
                d = today - timedelta(days=10-day_offset)
                status = "absent" if (candidate.id + day_offset) % 11 == 0 else ("late" if (candidate.id + day_offset) % 7 == 0 else "present")
                db.add(Attendance(candidate_id=candidate.id, batch_id=batch.id, attendance_date=d, status=status))
            for idx, score in enumerate((72 + candidate.id % 20, 78 + candidate.id % 17), start=1):
                db.add(Assessment(candidate_id=candidate.id, batch_id=batch.id,
                    assessment_name=f"Module {idx} Assessment", assessment_date=today-timedelta(days=idx*3),
                    score=float(score), max_score=100))
        db.add(ActivityLog(actor="System", action="database_seeded", module="System",
                            details="Demo trainers, batches, candidates, attendance and assessments created"))
        db.commit()
    finally:
        db.close()

def seed_demo_accounts():
    from app.core.rbac import DEMO_ROLES
    from app.core.security import hash_password

    db = SessionLocal()
    demo_password_hash = None
    try:
        for designation, config in DEMO_ROLES.items():
            user = db.query(User).filter(User.email == config["email"]).first()
            if user:
                continue
            linked_trainer = None
            if config.get("trainer_email"):
                linked_trainer = db.query(Trainer).filter(
                    Trainer.email == config["trainer_email"]
                ).first()
            department = config.get("department") or (
                linked_trainer.department if linked_trainer else
                "Top Leadership (C-Suite)" if designation in {"CEO", "VP"} else
                "Human Resources" if designation == "HR Head" else
                "Training"
            )
            if demo_password_hash is None:
                demo_password_hash = hash_password(secrets.token_urlsafe(32))
            db.add(User(
                full_name=config["display_name"],
                email=config["email"],
                password_hash=demo_password_hash,
                designation=designation,
                department=department,
                trainer_id=linked_trainer.id if linked_trainer else None,
                status="active",
                is_demo=True,
            ))
        db.commit()
    finally:
        db.close()
