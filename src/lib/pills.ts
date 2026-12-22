export type PillFamily =
  | 'web'
  | 'stream'
  | 'rpc'
  | 'enterprise'
  | 'data'
  | 'language'
  | 'ops'
  | 'good'
  | 'neutral';

const FAMILIES: Partial<Record<PillFamily, readonly string[]>> = {
  web: 'http,https,http/2,http2,http/3,http3,rest,webdav,web,web-ui,api,browser,real-browser,frontend,har,selenium,playwright'.split(
    ',',
  ),
  stream:
    'websocket,sse,mqtt,socket.io,webrtc,kafka,amqp,pulsar,rabbitmq,nats,rocketmq,jms,xmpp,messaging'.split(
      ',',
    ),
  rpc: 'grpc,soap,tcp,udp,ftp,ftps,sftp,sip,msrp,diameter,ldap,cli,protocol,multi-protocol,connections'.split(
    ',',
  ),
  enterprise:
    'sap,citrix,enterprise,commercial,salesforce,ibm,microsoft,smartbear,managed,saas'.split(
      ',',
    ),
  data: 'jdbc,mysql,postgresql,sql server,db2,mariadb,sql,redis,mongodb,cassandra,memcached,cql,oracle,database,tpc-c,transactions'.split(
    ',',
  ),
  language:
    'java,jvm,python,javascript,typescript,node.js,nodejs,go,golang,c,c++,rust,erlang,dotnet,.net,asp.net,csharp,fsharp,lua,tcl,yaml,shell,dsl,code,code-first,scripted,jmeter,gatling,k6,artillery,locust,selenium,asyncio,aiohttp'.split(
      ',',
    ),
  ops: 'ci-cd,observability,monitoring,kubernetes,cloud,aws,azure,lambda,infrastructure,automation,operator,helm,orchestration,distributed,distributed-load,analytics,analysis,reporting,grafana,ebpf,service-mesh,synthetic-monitoring,cluster,profiling'.split(
    ',',
  ),
};

const FAMILY_BY_VALUE = new Map<string, PillFamily>();
for (const [family, values] of Object.entries(FAMILIES)) {
  for (const value of values) {
    if (!FAMILY_BY_VALUE.has(value))
      FAMILY_BY_VALUE.set(value, family as PillFamily);
  }
}

export function pillFamily(value: string): PillFamily {
  return FAMILY_BY_VALUE.get(value.toLowerCase()) ?? 'neutral';
}

const OS_MARKS: Record<string, string> = {
  Windows: 'os-windows.svg',
  macOS: 'os-macos.svg',
  Linux: 'os-linux.png',
  FreeBSD: 'os-freebsd.svg',
};

export function osMark(value: string): string | undefined {
  return OS_MARKS[value];
}
