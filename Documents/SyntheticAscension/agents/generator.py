import random

def generate_synthetic_patients(condition: str, count: int):
    def generate_record(index):
        return {
            "patient_id": f"{condition[:3].upper()}-{index}",
            "condition": condition,
            "age_weeks": random.randint(10, 22),
            "NT_mm": round(random.uniform(3.5, 8.0), 1),
            "genetic_result": random.choice(["Normal", "Turner", "Trisomy 21"]),
            "outcome": random.choice(["Live Birth", "Termination", "Stillbirth"]),
        }

    return [generate_record(i) for i in range(count)]
