# service-images: risk

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|-----------|
| The bundle behaves unlike the source (0000066 R-002) | medium | high | REQ-2504 sends an event through all six images, and each image has its own start and stop test |
| The base image holds a known security fault (0000066 R-005) | medium | medium | The image has no shell and no package manager, and runs without root. A new digest brings the fixes |
| An image holds a secret or a test file (0000066 R-003) | low | high | The build context is one folder of built files. A unit test lists each file in it |
| A fault in the certificate maker stops every hosted start (ADR-0062) | low | high | A unit test serves TLS with the pair, and a system test does it across two containers |
| Two containers of `core-api` or `partner-portal` run at once and split the state (0000066 R-004) | medium | high | [quirks.md](quirks.md) says to run one of each and to stop the old one first |
