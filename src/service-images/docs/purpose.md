# service-images: purpose

`service-images` packs the six services for a host that runs containers (ADR-0059). It holds the bundle build, the image build, and two commands that run inside each image: the health check and the certificate maker. It changes no service.

## Responsible for

- Building one bundle for each service, with its contract, its page, and the event schemas.
- Building one image for each service from its bundle.
- Checking the health of a container from the inside.
- Making a certificate for the containers of one task (ADR-0062).
- Proving that each image runs with no root user, no shell, and a read-only file system.

## Not responsible for

- The settings, routes, and stop behaviour that each service owns.
- The Svix server and the ADOT collector. Their makers publish those images.
- Pushing an image, or starting one on AWS. `aws-hosting` describes that.
