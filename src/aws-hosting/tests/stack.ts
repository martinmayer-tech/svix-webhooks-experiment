import { readFileSync } from 'node:fs';
import { parseDocument, type CollectionTag, type ScalarTag, type YAMLMap, type YAMLSeq } from 'yaml';

/** The few CloudFormation functions that the templates use. Any other one throws in `resolve`. */
const FUNCTIONS = ['Ref', 'Sub', 'GetAtt', 'Select', 'GetAZs', 'If', 'Equals', 'Not', 'ImportValue'];
/** Any other tag stops the parse. CloudFormation documents `Fn::Contains` in its long form only. */
const customTags = FUNCTIONS.flatMap((name): (ScalarTag | CollectionTag)[] => {
  const key = name === 'Ref' ? name : `Fn::${name}`;
  const wrap = (value: unknown) => ({ [key]: value });
  return [
    { tag: `!${name}`, resolve: (text: string) => wrap(text) },
    { tag: `!${name}`, collection: 'seq', resolve: (node) => wrap((node as YAMLSeq).toJSON()) },
    { tag: `!${name}`, collection: 'map', resolve: (node) => wrap((node as YAMLMap).toJSON()) },
  ];
});

export type Json = string | number | boolean | null | undefined | Json[] | { [key: string]: Json };
export type JsonMap = { [key: string]: Json };
export interface Resource {
  Type: string;
  DependsOn?: string | string[];
  Properties: JsonMap;
}
export interface Template {
  Parameters?: Record<string, { Default?: string; AllowedValues?: string[] }>;
  Conditions?: Record<string, Json>;
  Rules?: Record<string, { Assertions: { Assert: Json }[] }>;
  Resources: Record<string, Resource>;
  Outputs?: Record<string, { Value: Json; Export?: { Name: Json } }>;
}

export const templateText = (name: string) => readFileSync(new URL(`../templates/${name}.yaml`, import.meta.url), 'utf8');
export const loadTemplate = (name: string): Template => {
  const document = parseDocument(templateText(name), { customTags });
  const [fault] = [...document.errors, ...document.warnings];
  if (fault !== undefined) throw fault;
  return document.toJS() as Template;
};

const isMap = (value: Json): value is JsonMap => typeof value === 'object' && value !== null && !Array.isArray(value);
const NO_VALUE = Symbol('AWS::NoValue') as unknown as undefined;

/**
 * One stack as CloudFormation would see it: a template, its parameters, and the exports of earlier stacks.
 * `made` holds values that only AWS knows, such as the host name of a database, by their `GetAtt` or `Ref` name.
 */
export class Stack {
  readonly template: Template;
  private readonly parameters: Record<string, string>;

  constructor(
    readonly name: string,
    template: string,
    parameters: Record<string, string>,
    private readonly made: Record<string, string> = {},
    private readonly imports: Record<string, string> = {},
  ) {
    this.template = loadTemplate(template);
    this.parameters = { ...parameters };
    for (const [key, { Default }] of Object.entries(this.template.Parameters ?? {})) {
      const value = parameters[key] ?? Default;
      if (value === undefined) throw new Error(`${name} needs the parameter ${key}.`);
      this.parameters[key] = String(value);
    }
  }

  /** The exports, by name. A later stack takes them as its imports. */
  exports(): Record<string, string> {
    const outputs = Object.values(this.template.Outputs ?? {}).filter((output) => output.Export !== undefined);
    return Object.fromEntries(outputs.map(({ Value, Export }) => [this.text(Export?.Name), this.text(Value)]));
  }

  /** The resources of one type, by logical id, with every function resolved. */
  resources(type: string): [string, JsonMap][] {
    return Object.entries(this.template.Resources)
      .filter(([, resource]) => resource.Type === type)
      .map(([id, resource]) => [id, this.resolve(resource.Properties) as JsonMap]);
  }

  /** Whether the parameters pass every rule of the template. */
  passesRules(): boolean {
    return Object.values(this.template.Rules ?? {}).every(({ Assertions }) => Assertions.every(({ Assert }) => this.resolve(Assert) === true));
  }

  resolve(value: Json): Json {
    if (Array.isArray(value)) return value.map((item) => this.resolve(item)).filter((item) => item !== NO_VALUE);
    if (!isMap(value)) return value;
    const [entry, ...others] = Object.entries(value);
    if (entry === undefined || others.length > 0 || !(entry[0] === 'Ref' || entry[0].startsWith('Fn::'))) {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, this.resolve(item)]));
    }
    return this.call(entry[0], entry[1]);
  }

  private text(value: Json): string {
    const resolved = this.resolve(value);
    if (typeof resolved !== 'string' && typeof resolved !== 'number') throw new Error(`Not a text: ${JSON.stringify(value)}`);
    return String(resolved);
  }

  private call(name: string, input: Json): Json {
    const list = Array.isArray(input) ? input : [];
    switch (name) {
      case 'Ref':
        return this.lookUp(String(input));
      case 'Fn::GetAtt':
        return this.lookUp(list.length > 0 ? list.join('.') : String(input));
      case 'Fn::Sub': {
        const [text, own] = Array.isArray(input) ? (input as [string, JsonMap]) : [String(input), {}];
        return text.replace(/\$\{([^}!]+)\}/g, (_match, key: string) => (key in own ? this.text(own[key]) : this.text(this.lookUp(key))));
      }
      case 'Fn::ImportValue': {
        const found = this.imports[this.text(input)];
        if (found === undefined) throw new Error(`${this.name} imports ${this.text(input)}, which no stack exports.`);
        return found;
      }
      case 'Fn::GetAZs':
        return ['zone-a', 'zone-b'];
      case 'Fn::Select':
        return (this.resolve(list[1]) as Json[])[Number(list[0])];
      case 'Fn::Equals':
        return this.text(list[0]) === this.text(list[1]);
      case 'Fn::Not':
        return this.resolve(list[0]) !== true;
      case 'Fn::Contains':
        return (this.resolve(list[0]) as Json[]).includes(this.resolve(list[1]));
      case 'Fn::If':
        return this.resolve(this.resolve(this.template.Conditions?.[String(list[0])]) === true ? list[1] : list[2]);
      default:
        throw new Error(`The resolver does not know ${name}.`);
    }
  }

  private lookUp(key: string): Json {
    const pseudo: Record<string, Json> = {
      'AWS::StackName': this.name,
      'AWS::Region': 'eu-west-2',
      'AWS::AccountId': '000000000000',
      'AWS::Partition': 'aws',
      'AWS::URLSuffix': 'amazonaws.com',
      'AWS::NoValue': NO_VALUE,
    };
    if (key in pseudo) return pseudo[key];
    const known = this.parameters[key] ?? this.made[key];
    if (known !== undefined) return known;
    const [id = '', attribute] = key.split('.');
    const resource = this.template.Resources[id];
    if (resource === undefined) throw new Error(`${this.name} has no ${id}.`);
    if (attribute === undefined) return id;
    return resource.Properties[attribute] === undefined ? key : this.resolve(resource.Properties[attribute]);
  }
}

export interface Container {
  name: string;
  image: string;
  essential: boolean;
  env: Record<string, string>;
  /** The settings that come from AWS Secrets Manager or AWS Systems Manager, with the place of each value. */
  secrets: Record<string, string>;
  ports: number[];
  mounts: { volume: string; path: string }[];
  waits: { name: string; until: string }[];
  properties: JsonMap;
}
export interface Task {
  id: string;
  properties: JsonMap;
  containers: Container[];
}

export const maps = (value: Json) => (value ?? []) as JsonMap[];
const byName = (value: Json, field: string) => Object.fromEntries(maps(value).map((item) => [String(item['Name']), String(item[field])]));

/** The task definitions of a stack, as Amazon ECS would run them. */
export function tasksOf(stack: Stack): Task[] {
  return stack.resources('AWS::ECS::TaskDefinition').map(([id, properties]) => ({
    id,
    properties,
    containers: maps(properties['ContainerDefinitions']).map((container) => ({
      name: String(container['Name']),
      image: String(container['Image']),
      essential: container['Essential'] === true,
      env: byName(container['Environment'], 'Value'),
      secrets: byName(container['Secrets'], 'ValueFrom'),
      ports: maps(container['PortMappings']).map((port) => Number(port['ContainerPort'])),
      mounts: maps(container['MountPoints']).map((mount) => ({ volume: String(mount['SourceVolume']), path: String(mount['ContainerPath']) })),
      waits: maps(container['DependsOn']).map((wait) => ({ name: String(wait['ContainerName']), until: String(wait['Condition']) })),
      properties: container,
    })),
  }));
}

export const SYSTEM_SECRET = 'arn:aws:secretsmanager:eu-west-2:000000000000:secret:webhooks/system-AbCdEf';
export const PARTNER_SECRET = 'arn:aws:secretsmanager:eu-west-2:000000000000:secret:webhooks/acme-AbCdEf';
export const DOMAIN = 'hooks.example.com';

/** The three stacks of the deploy guide, with made-up values. */
export function guideStacks(tag: string, made: Record<string, string> = {}, partner: Record<string, string> = {}, system: Record<string, string> = {}) {
  const registry = new Stack('webhooks-registry', 'registry', {});
  const main = new Stack(
    'webhooks',
    'system',
    { Domain: DOMAIN, HostedZoneId: 'Z0000000000000', AlarmEmail: 'operator@example.com', ImageTag: tag, SecretArn: SYSTEM_SECRET, ...system },
    made,
    registry.exports(),
  );
  const acme = new Stack(
    'webhooks-acme',
    'partner',
    { PartnerName: 'acme', Slot: '1', ImageTag: tag, SecretArn: PARTNER_SECRET, ...partner },
    made,
    { ...registry.exports(), ...main.exports() },
  );
  return { registry, system: main, partner: acme };
}
