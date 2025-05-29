from fastapi import APIRouter
from models.schemas import AgentRequest
from agents.generator import generate_synthetic_patients

router = APIRouter()

@router.post("/run-agent")
async def run_agent(request: AgentRequest):
    data = generate_synthetic_patients(request.condition, request.count)
    return {"cohort": data}
