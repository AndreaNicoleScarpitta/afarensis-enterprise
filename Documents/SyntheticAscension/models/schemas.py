from pydantic import BaseModel

class AgentRequest(BaseModel):
    condition: str
    count: int



