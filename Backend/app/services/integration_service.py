from datetime import datetime, timezone

PROVIDERS = {
    "outlook": {"name": "Microsoft Outlook", "status": "mock_connected", "capabilities": ["mail.read", "mail.draft"]},
    "teams": {"name": "Microsoft Teams", "status": "mock_connected", "capabilities": ["meeting.create", "meeting.join"]},
    "canva": {"name": "Canva", "status": "mock_connected", "capabilities": ["design.open", "design.export"]}
}

def list_integrations():
    return [{"provider": key, **value} for key, value in PROVIDERS.items()]

def mock_action(provider: str, action: str, payload: dict):
    if provider not in PROVIDERS:
        raise ValueError("Unsupported integration provider")
    allowed = {
        "outlook": {"list_messages", "create_draft"},
        "teams": {"create_meeting", "join_meeting"},
        "canva": {"open_design", "export_design"}
    }
    if action not in allowed[provider]:
        raise ValueError(f"Action '{action}' is not supported for {provider}")
    return {
        "provider": provider,
        "action": action,
        "status": "simulated_success",
        "payload": payload,
        "executed_at": datetime.now(timezone.utc).isoformat(),
        "message": "Mock connector executed. Configure provider OAuth credentials to enable live API calls."
    }
