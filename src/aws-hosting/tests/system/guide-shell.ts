import { execFile } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { DOMAIN } from '../stack.js';
import { MADE, QUEUE_ARNS, REPLAY_ARNS, TAG } from './fargate.js';

const run = promisify(execFile);
const REPO = fileURLToPath(new URL('../../../../', import.meta.url));

/** What the system stack puts out, as far as the guides read it. */
const OUTPUTS = { DeadLetterQueueUrl: MADE.DeadLetterQueue, ...QUEUE_ARNS, ...REPLAY_ARNS };

// This `aws` never calls AWS. It keeps each secret in a file, and answers a create with a made-up ARN.
// It sends an SQS or EventBridge command to the stand-in, with each flag as a field of the call.
const AWS = `#!/bin/bash
if [ "$1" = cloudformation ]; then
  output=$(sed -n "s/.*OutputKey=='\\([A-Za-z]*\\)'.*/\\1/p" <<< "$*")
  [ -z "$output" ] || jq -re --arg output "$output" '.[$output]' <<< '${JSON.stringify(OUTPUTS)}'
  exit
fi
if [ "$1" = sqs ] || [ "$1" = events ]; then
  host=$1 prefix=AmazonSQS version=1.0
  [ "$1" = sqs ] || prefix=AWSEvents version=1.1
  operation=$(sed -E 's/(^|-)([a-z])/\\U\\2/g' <<< "$2")
  shift 2
  body={}
  while [ $# -gt 0 ]; do
    field=$(sed -E 's/^--//; s/(^|-)([a-z])/\\U\\2/g' <<< "$1")
    [ "$field" = Output ] || [ "$field" = Query ] || body=$(jq -c --arg field "$field" --arg value "$2" '.[$field] = ($value | fromjson? // $value)' <<< "$body")
    shift 2
  done
  exec curl -sS -X POST "https://$host.eu-west-2.amazonaws.com" -H "x-amz-target: $prefix.$operation" -H "content-type: application/x-amz-json-$version" -d "$body"
fi
while [ $# -gt 0 ]; do
  case "$1" in
    --name | --secret-id) name=$2 ;;
    --secret-string) file=\${2#file://} ;;
  esac
  shift
done
[ -z "$file" ] || cp "$file" "$STORE/\${name//\\//.}.json"
echo "arn:aws:secretsmanager:eu-west-2:000000000000:secret:$name-AbCdEf"
`;
const CURL = '#!/bin/bash\nexec "$REAL_CURL" --insecure --noproxy "*" --connect-to "::10.0.0.10:443" "$@"\n';

/** Runs blocks of the deploy guide one after the other, and keeps their exported variables. */
export class GuideShell {
  private readonly tools: string;
  private readonly store: string;
  private readonly state: string;

  constructor(folder: string) {
    this.tools = join(folder, 'tools');
    this.store = join(folder, 'store');
    this.state = join(folder, 'state.sh');
    for (const path of [this.tools, this.store, join(folder, 'secrets')]) mkdirSync(path, { mode: 0o700 });
    for (const [name, text] of [['aws', AWS], ['curl', CURL]] as const) {
      writeFileSync(join(this.tools, name), text);
      chmodSync(join(this.tools, name), 0o700);
    }
    writeFileSync(this.state, `export DOMAIN=${DOMAIN} IMAGE_TAG=${TAG} SECRETS=${join(folder, 'secrets')} ZONE_ID=Z0\n`);
  }

  async run(block: string): Promise<string> {
    const { stdout: curl } = await run('bash', ['-c', 'command -v curl']);
    const { PATH = '', HOME = '' } = process.env;
    const env = { PATH: `${this.tools}:${PATH}`, HOME, STORE: this.store, REAL_CURL: curl.trim() };
    const script = `set -euo pipefail\nsource ${this.state}\n${block}\nexport -p > ${this.state}`;
    return (await run('bash', ['-c', script], { cwd: REPO, env })).stdout;
  }

  /** The values of a secret, as the guide last stored them. */
  secret(name: string): Record<string, string> {
    const file = join(this.store, `${name.replace('/', '.')}.json`);
    return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>) : {};
  }

  variable(name: string): string {
    return new RegExp(`^declare -x ${name}="(.*)"$`, 'm').exec(readFileSync(this.state, 'utf8'))?.[1] ?? '';
  }
}
