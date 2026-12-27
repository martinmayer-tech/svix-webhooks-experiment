// ADR-0033 lists these ranges. Each IPv4 range is [first octets as a 32-bit number, prefix length].
const PRIVATE_IPV4: readonly (readonly [number, number])[] = [
  [0x00000000, 8], // 0.0.0.0/8
  [0x0a000000, 8], // 10.0.0.0/8
  [0x64400000, 10], // 100.64.0.0/10
  [0x7f000000, 8], // 127.0.0.0/8
  [0xa9fe0000, 16], // 169.254.0.0/16
  [0xac100000, 12], // 172.16.0.0/12
  [0xc0586300, 24], // 192.88.99.0/24
  [0xc0a80000, 16], // 192.168.0.0/16
  [0xc0000000, 24], // 192.0.0.0/24
  [0xc0000200, 24], // 192.0.2.0/24
  [0xc6120000, 15], // 198.18.0.0/15
  [0xc6336400, 24], // 198.51.100.0/24
  [0xcb007100, 24], // 203.0.113.0/24
  [0xe0000000, 4], // 224.0.0.0/4
  [0xf0000000, 4], // 240.0.0.0/4, which holds 255.255.255.255
];

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function ipv4Value(host: string): number | undefined {
  const match = IPV4.exec(host);
  if (match === null) return undefined;
  const octets = match.slice(1).map(Number);
  if (octets.some((octet) => octet > 255)) return undefined;
  return octets.reduce((value, octet) => value * 256 + octet, 0);
}

function isPrivateIpv4(value: number): boolean {
  return PRIVATE_IPV4.some(([base, bits]) => Math.floor(value / 2 ** (32 - bits)) === Math.floor(base / 2 ** (32 - bits)));
}

/** The eight 16-bit groups of an IPv6 address, or undefined when the text is not one. */
function ipv6Groups(host: string): number[] | undefined {
  // A trailing dotted IPv4 part, as in ::ffff:127.0.0.1, becomes two hex groups.
  const lastColon = host.lastIndexOf(':');
  const dotted = lastColon === -1 ? undefined : ipv4Value(host.slice(lastColon + 1));
  const text =
    dotted === undefined
      ? host
      : `${host.slice(0, lastColon + 1)}${Math.floor(dotted / 0x10000).toString(16)}:${(dotted % 0x10000).toString(16)}`;
  const halves = text.split('::');
  if (halves.length > 2) return undefined;
  const parse = (part: string): number[] | undefined => {
    if (part === '') return [];
    const groups = part.split(':');
    if (groups.some((group) => !/^[0-9a-f]{1,4}$/i.test(group))) return undefined;
    return groups.map((group) => parseInt(group, 16));
  };
  const head = parse(halves[0] ?? '');
  const rest = halves.length === 2 ? parse(halves[1] ?? '') : [];
  if (head === undefined || rest === undefined) return undefined;
  const known = head.length + rest.length;
  if (halves.length === 2) {
    if (known > 7) return undefined;
    return [...head, ...new Array<number>(8 - known).fill(0), ...rest];
  }
  return known === 8 ? head : undefined;
}

/** True when the leading groups equal `prefix`, group by group. */
function startsWith(groups: number[], prefix: readonly number[]): boolean {
  return prefix.every((group, index) => groups[index] === group);
}

/**
 * Only 2000::/3 holds public addresses today, so every address outside it counts as private. That covers
 * loopback, fc00::/7, fe80::/10, fec0::/10, ff00::/8, and the NAT64 and SIIT prefixes (ADR-0033, ADR-0050).
 */
function isPrivateIpv6(groups: number[]): boolean {
  const [first = 0, second = 0] = groups;
  const mapped = groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff;
  if (mapped) return isPrivateIpv4((groups[6] ?? 0) * 0x10000 + (groups[7] ?? 0));
  if ((first & 0xe000) !== 0x2000) return true;
  if (first === 0x2002) return true; // 2002::/16 (6to4)
  if (startsWith(groups, [0x2001, 0])) return true; // 2001::/32 (Teredo)
  if (startsWith(groups, [0x2001, 0x2, 0])) return true; // 2001:2::/48 (benchmark)
  if (first === 0x2001 && second === 0xdb8) return true; // 2001:db8::/32 (documentation)
  return first === 0x3fff && second < 0x1000; // 3fff::/20 (documentation)
}

/**
 * True when `hostname` (as `URL.hostname` gives it) names a loopback, private, shared,
 * link-local, multicast, reserved, or documentation address, or a localhost name.
 * It reads the text only. `isPublicHost` looks a name up.
 */
export function isPrivateHost(hostname: string): boolean {
  let host = hostname.toLowerCase();
  if (host.startsWith('[') && host.endsWith(']')) {
    const groups = ipv6Groups(host.slice(1, -1));
    return groups === undefined || isPrivateIpv6(groups);
  }
  while (host.endsWith('.')) host = host.slice(0, -1);
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  const value = ipv4Value(host);
  return value !== undefined && isPrivateIpv4(value);
}
