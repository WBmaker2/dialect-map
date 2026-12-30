export type RouteName =
  | "home"
  | "quiz"
  | "dictionary"
  | "collection"
  | "compare"
  | "review"
  | "match"
  | "present"
  | "teacher";

export type Route = {
  name: RouteName;
  params: URLSearchParams;
  raw: string;
};

const ROUTE_NAMES: RouteName[] = [
  "home",
  "quiz",
  "dictionary",
  "collection",
  "compare",
  "review",
  "match",
  "present",
  "teacher",
];

export function parseRoute(hash: string): Route {
  const raw = hash && hash.startsWith("#") ? hash : `#${hash || "/home"}`;
  const withoutHash = raw.slice(1).replace(/^\/+/, "");
  const [pathPart, queryPart = ""] = withoutHash.split("?");
  const name = (pathPart.split("/")[0] || "home") as RouteName;
  const validName = ROUTE_NAMES.includes(name) ? name : "home";
  return {
    name: validName,
    params: new URLSearchParams(queryPart),
    raw,
  };
}

export function buildHash(name: RouteName, params: Record<string, string | undefined> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, value);
  }
  const query = search.toString();
  return `#/${name}${query ? `?${query}` : ""}`;
}

/**
 * 해시 라우터. 같은 해시로 이동해도 화면을 새로 그리도록 hashchange를 직접 발생시킨다.
 * (예: 결과 화면에서 새 퀴즈를 시작할 때)
 */
export function navigateTo(hash: string): void {
  const target = hash.startsWith("#") ? hash : `#${hash}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = target;
  }
}

export class HashRouter {
  private readonly onChange: (route: Route) => void;
  private started = false;

  constructor(onChange: (route: Route) => void) {
    this.onChange = onChange;
  }

  private readonly handleHashChange = (): void => {
    this.onChange(parseRoute(window.location.hash || "#/home"));
  };

  start(): void {
    if (this.started) return;
    this.started = true;
    window.addEventListener("hashchange", this.handleHashChange);
    if (!window.location.hash) {
      window.history.replaceState(null, "", "#/home");
    }
    this.onChange(parseRoute(window.location.hash || "#/home"));
  }

  stop(): void {
    window.removeEventListener("hashchange", this.handleHashChange);
    this.started = false;
  }
}
