from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./sidelinebox.db"
    MIN_TRIALS_FOR_BASELINE: int = 3
    AUDIO_MIN_DURATION_S: float = 1.5
    NOISE_GATE_DB: float = -40.0

    # Minimum standard deviation floors to prevent divide-by-zero during z-score calculation
    MIN_SD_FLOORS: dict[str, float] = {
        "jitter": 0.002,
        "shimmer": 0.01,
        "f0_stability": 1.5,        # Hz
        "pause_distribution": 0.02,
        "ear_stability": 0.005,
        "pursuit_latency": 15.0,    # ms
        "fixation_stability": 0.003
    }

    class Config:
        env_file = ".env"

settings = Settings()
