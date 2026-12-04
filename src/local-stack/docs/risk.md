# local-stack: Risk

Last updated: 0000002-platform-skeleton

| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|------------|--------|------------|
| R-001 | Docker Hub rate limits fail image pulls | medium | medium | The 120-second bound starts after the pull |
| R-002 | Kafka starts slower than 120 seconds | low | medium | Health check every 5 seconds with a start period |
| R-003 | An image tag changes behaviour | low | medium | Every tag is a fixed version |
| R-004 | A developer commits a real secret | low | high | `.env` is git-ignored, and `.env.example` holds empty secrets |
