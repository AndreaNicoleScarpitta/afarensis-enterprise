import { useState } from 'react'
import { ExternalLink, Terminal, BookOpen, Wrench, FileText, Copy, Check, ChevronRight } from 'lucide-react'

const BASE = 'http://localhost:8000'
const API  = `${BASE}/api/v1`

type Tab = 'tutorial' | 'howto' | 'reference'

function CodeBlock({ code, lang = 'bash' }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="relative group rounded-lg bg-gray-900 border border-gray-700 overflow-hidden my-3">
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <span className="text-[11px] text-gray-400 font-mono">{lang}</span>
        <button
          onClick={copy}
          className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-white transition-colors"
        >
          {copied ? <Check className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="px-4 py-3 text-[12px] text-gray-100 font-mono overflow-x-auto whitespace-pre leading-relaxed">{code}</pre>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h2 className="text-base font-semibold text-gray-900 mb-3 pb-2 border-b border-gray-100">{title}</h2>
      <div className="space-y-3 text-sm text-gray-700 leading-relaxed">{children}</div>
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 mb-5">
      <div className="shrink-0 w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center mt-0.5">{n}</div>
      <div className="flex-1">
        <p className="font-medium text-gray-900 mb-1">{title}</p>
        <div className="text-sm text-gray-600">{children}</div>
      </div>
    </div>
  )
}

// ── Tutorial tab ──────────────────────────────────────────────────────────────
function Tutorial() {
  return (
    <div>
      <p className="text-sm text-gray-600 mb-6">
        Get from zero to a submitted API request in under five minutes. You'll authenticate,
        list your projects, and upload a piece of evidence — entirely from the command line.
      </p>

      <Section title="Prerequisites">
        <p>You need <code className="bg-gray-100 px-1 rounded text-xs font-mono">curl</code> and a running Afarensis backend (<code className="bg-gray-100 px-1 rounded text-xs font-mono">http://localhost:8000</code> in dev).</p>
      </Section>

      <Section title="Step-by-step walkthrough">
        <Step n={1} title="Authenticate and store your token">
          <p className="mb-1">Exchange your credentials for a JWT access token:</p>
          <CodeBlock code={`TOKEN=$(curl -s -X POST ${API}/auth/login \\
  -H "Content-Type: application/json" \\
  -d '{"email":"admin@syntheticascendancy.tech","password":"admin123"}' \\
  | python -c "import sys,json; print(json.load(sys.stdin)['access_token'])")

echo "Logged in. Token: \${TOKEN:0:20}..."`} />
          <p className="text-xs text-gray-500 mt-1">The token is valid for 60 minutes. Store it as an env var for the rest of the session.</p>
        </Step>

        <Step n={2} title="List your projects">
          <CodeBlock code={`curl -s ${API}/projects \\
  -H "Authorization: Bearer $TOKEN" | python -m json.tool`} />
        </Step>

        <Step n={3} title="Create a project">
          <CodeBlock code={`curl -s -X POST ${API}/projects \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "My First ECA Study",
    "description": "Phase 3 single-arm study with external control arm",
    "status": "draft"
  }' | python -m json.tool`} />
          <p className="text-xs text-gray-500 mt-1">Save the returned <code className="font-mono">id</code> — you'll use it as <code className="font-mono">PROJECT_ID</code> below.</p>
        </Step>

        <Step n={4} title="Upload evidence to the project">
          <CodeBlock code={`PROJECT_ID="<paste-your-project-id>"

curl -s -X POST ${API}/projects/$PROJECT_ID/evidence \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "Phase 3 RCT — Primary Endpoint",
    "source": "pubmed",
    "content": "Patients receiving XY-301 showed a statistically significant reduction...",
    "quality_score": 85
  }' | python -m json.tool`} />
        </Step>

        <Step n={5} title="Verify the evidence was recorded">
          <CodeBlock code={`curl -s ${API}/projects/$PROJECT_ID/evidence \\
  -H "Authorization: Bearer $TOKEN" | python -m json.tool`} />
        </Step>
      </Section>

      <Section title="What's next?">
        <p>Switch to the <strong>How-To Guide</strong> tab for task-specific recipes, or the <strong>Reference</strong> tab for the full interactive API spec.</p>
      </Section>
    </div>
  )
}

// ── How-To tab ────────────────────────────────────────────────────────────────
function HowTo() {
  const recipes: Array<{ title: string; description: string; code: string }> = [
    {
      title: 'Refresh an expired token',
      description: 'Use the httpOnly refresh-token cookie to get a new access token without re-entering credentials.',
      code: `curl -s -X POST ${API}/auth/refresh \\
  -H "Content-Type: application/json" \\
  --cookie-jar cookies.txt \\
  --cookie cookies.txt | python -m json.tool`,
    },
    {
      title: 'Get the current user profile',
      description: 'Verify who you are authenticated as.',
      code: `curl -s ${API}/auth/me \\
  -H "Authorization: Bearer $TOKEN" | python -m json.tool`,
    },
    {
      title: 'Lock a protocol (CFR Part 11)',
      description: 'Freeze the study protocol. This is an irreversible audit event.',
      code: `curl -s -X POST ${API}/projects/$PROJECT_ID/lock \\
  -H "Authorization: Bearer $TOKEN" | python -m json.tool`,
    },
    {
      title: 'Fetch the audit trail for a project',
      description: 'Retrieve all recorded audit events for regulatory inspection.',
      code: `curl -s "${API}/projects/$PROJECT_ID/audit?page=1&page_size=50" \\
  -H "Authorization: Bearer $TOKEN" | python -m json.tool`,
    },
    {
      title: 'Run a bias sensitivity analysis',
      description: 'Trigger server-side analysis on the current cohort.',
      code: `curl -s -X POST ${API}/projects/$PROJECT_ID/bias-analysis \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"method": "e_value", "confounding_strength": 1.5}' \\
  | python -m json.tool`,
    },
    {
      title: 'Export a regulatory output package',
      description: 'Generate a submission-ready artifact bundle (SAR, CSR, eCTD).',
      code: `curl -s -X POST ${API}/projects/$PROJECT_ID/regulatory-output/export \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"format": "ectd", "include_audit_trail": true}' \\
  -o export.zip`,
    },
    {
      title: 'Paginate through evidence',
      description: 'Retrieve evidence in pages for large projects.',
      code: `# Page 2, 25 items per page
curl -s "${API}/projects/$PROJECT_ID/evidence?page=2&page_size=25" \\
  -H "Authorization: Bearer $TOKEN" | python -m json.tool`,
    },
    {
      title: 'Use Python instead of curl',
      description: 'A minimal Python snippet using the requests library.',
      code: `import requests

BASE = "${API}"
session = requests.Session()

# Login
r = session.post(f"{BASE}/auth/login",
    json={"email": "admin@syntheticascendancy.tech", "password": "admin123"})
token = r.json()["access_token"]
session.headers["Authorization"] = f"Bearer {token}"

# List projects
projects = session.get(f"{BASE}/projects").json()
print([p["name"] for p in projects.get("items", projects)])`,
      lang: 'python',
    },
  ]

  return (
    <div>
      <p className="text-sm text-gray-600 mb-6">
        Targeted recipes for common tasks. Each is a self-contained curl command you can run
        directly — set <code className="bg-gray-100 px-1 rounded text-xs font-mono">TOKEN</code> and{' '}
        <code className="bg-gray-100 px-1 rounded text-xs font-mono">PROJECT_ID</code> first (see Tutorial).
      </p>

      <div className="space-y-6">
        {recipes.map(r => (
          <div key={r.title} className="border border-gray-100 rounded-lg p-4 bg-gray-50/50">
            <div className="flex items-start gap-2 mb-1">
              <ChevronRight className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-gray-900">{r.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{r.description}</p>
              </div>
            </div>
            <CodeBlock code={r.code} lang={(r as any).lang ?? 'bash'} />
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Reference tab ─────────────────────────────────────────────────────────────
function Reference() {
  const groups: Array<{ group: string; endpoints: Array<{ method: string; path: string; description: string }> }> = [
    {
      group: 'Authentication',
      endpoints: [
        { method: 'POST', path: '/auth/login', description: 'Exchange credentials for JWT access + refresh tokens' },
        { method: 'GET',  path: '/auth/me', description: 'Get the current authenticated user profile' },
        { method: 'POST', path: '/auth/refresh', description: 'Rotate access token using httpOnly refresh cookie' },
        { method: 'POST', path: '/auth/logout', description: 'Invalidate the current session (client-side token removal)' },
        { method: 'POST', path: '/auth/forgot-password', description: 'Request a 6-digit password reset code' },
        { method: 'POST', path: '/auth/verify-reset-code', description: 'Validate a reset code and receive a reset token' },
        { method: 'POST', path: '/auth/reset-password', description: 'Set a new password using a valid reset token' },
      ],
    },
    {
      group: 'Projects',
      endpoints: [
        { method: 'GET',    path: '/projects', description: 'List all projects (paginated)' },
        { method: 'POST',   path: '/projects', description: 'Create a new project' },
        { method: 'GET',    path: '/projects/{id}', description: 'Get a single project by ID' },
        { method: 'PUT',    path: '/projects/{id}', description: 'Update project metadata' },
        { method: 'DELETE', path: '/projects/{id}', description: 'Archive (soft-delete) a project' },
        { method: 'POST',   path: '/projects/{id}/lock', description: 'Lock protocol — CFR Part 11 audit event' },
      ],
    },
    {
      group: 'Evidence',
      endpoints: [
        { method: 'GET',  path: '/projects/{id}/evidence', description: 'List evidence for a project (paginated)' },
        { method: 'POST', path: '/projects/{id}/evidence', description: 'Add a new evidence record' },
        { method: 'GET',  path: '/evidence/{id}', description: 'Retrieve a single evidence record' },
        { method: 'PUT',  path: '/evidence/{id}', description: 'Update evidence metadata or content' },
        { method: 'POST', path: '/evidence/{id}/review', description: 'Submit a reviewer decision on an evidence record' },
      ],
    },
    {
      group: 'Audit & Compliance',
      endpoints: [
        { method: 'GET', path: '/projects/{id}/audit', description: 'Fetch full audit trail for a project' },
        { method: 'GET', path: '/audit', description: 'Global audit log (admin only)' },
        { method: 'GET', path: '/system/metrics', description: 'Request latency, error rates, uptime (admin only)' },
      ],
    },
    {
      group: 'Regulatory Output',
      endpoints: [
        { method: 'POST', path: '/projects/{id}/regulatory-output/export', description: 'Generate SAR / CSR / eCTD export bundle' },
        { method: 'GET',  path: '/projects/{id}/regulatory-output', description: 'List previous exports' },
        { method: 'POST', path: '/projects/{id}/bias-analysis', description: 'Trigger server-side bias/sensitivity analysis' },
      ],
    },
    {
      group: 'System',
      endpoints: [
        { method: 'GET', path: '/health', description: 'Service health check (no auth required)' },
        { method: 'GET', path: '/', description: 'API root — returns version and available endpoints' },
      ],
    },
  ]

  const methodColor: Record<string, string> = {
    GET:    'bg-blue-50 text-blue-700 border-blue-200',
    POST:   'bg-green-50 text-green-700 border-green-200',
    PUT:    'bg-amber-50 text-amber-700 border-amber-200',
    DELETE: 'bg-red-50 text-red-700 border-red-200',
    PATCH:  'bg-purple-50 text-purple-700 border-purple-200',
  }

  return (
    <div>
      <p className="text-sm text-gray-600 mb-4">
        Quick reference for all endpoints. For live interactive docs with request/response schemas,
        use the OpenAPI explorer below.
      </p>

      {/* OpenAPI links */}
      <div className="flex flex-wrap gap-3 mb-7 p-4 bg-blue-50 border border-blue-100 rounded-lg">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-blue-900 mb-0.5">Interactive API Explorer</p>
          <p className="text-xs text-blue-700">Try any endpoint directly in your browser with full request/response schema documentation.</p>
        </div>
        <div className="flex flex-col gap-2 shrink-0">
          <a
            href={`${BASE}/docs`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-md hover:bg-blue-700 transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            Swagger UI
          </a>
          <a
            href={`${BASE}/redoc`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-blue-700 border border-blue-200 text-xs font-medium rounded-md hover:bg-blue-50 transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            ReDoc
          </a>
          <a
            href={`${BASE}/openapi.json`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-gray-600 border border-gray-200 text-xs font-medium rounded-md hover:bg-gray-50 transition-colors"
          >
            <FileText className="h-3 w-3" />
            openapi.json
          </a>
        </div>
      </div>

      {/* Endpoint tables */}
      <div className="space-y-6">
        {groups.map(g => (
          <div key={g.group}>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">{g.group}</h3>
            <div className="border border-gray-100 rounded-lg overflow-hidden">
              {g.endpoints.map((ep, i) => (
                <div
                  key={ep.path}
                  className={`flex items-center gap-3 px-4 py-2.5 text-sm ${i < g.endpoints.length - 1 ? 'border-b border-gray-50' : ''} hover:bg-gray-50/50`}
                >
                  <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded border font-mono ${methodColor[ep.method] ?? 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                    {ep.method}
                  </span>
                  <code className="shrink-0 text-xs text-gray-800 font-mono">{ep.path}</code>
                  <span className="text-xs text-gray-500 truncate">{ep.description}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 p-3 bg-gray-50 rounded-lg border border-gray-100">
        <p className="text-xs text-gray-500">
          All endpoints are prefixed with <code className="font-mono bg-white border border-gray-200 px-1 rounded">/api/v1</code>.
          Most require a <code className="font-mono bg-white border border-gray-200 px-1 rounded">Authorization: Bearer &lt;token&gt;</code> header.
          Rate limits: 5 requests/minute on auth endpoints, 100/minute elsewhere.
        </p>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ApiDocs() {
  const [tab, setTab] = useState<Tab>('tutorial')

  const tabs: Array<{ id: Tab; label: string; icon: React.ElementType; sub: string }> = [
    { id: 'tutorial',   label: 'Tutorial',      icon: BookOpen, sub: 'Start here' },
    { id: 'howto',      label: 'How-To Guide',  icon: Wrench,   sub: 'Task recipes' },
    { id: 'reference',  label: 'Reference',     icon: Terminal, sub: 'Full endpoint list' },
  ]

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <Terminal className="h-5 w-5 text-blue-600" />
          <h1 className="text-xl font-bold text-gray-900">API &amp; CLI Documentation</h1>
        </div>
        <p className="text-sm text-gray-500">
          Operate Afarensis programmatically — automate workflows, integrate with CI/CD pipelines,
          and build on top of the platform.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-[11px] font-mono bg-gray-100 text-gray-600 px-2 py-0.5 rounded border border-gray-200">
            Base URL: {BASE}/api/v1
          </span>
          <a
            href={`${BASE}/docs`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-700"
          >
            <ExternalLink className="h-3 w-3" />
            Open Swagger UI
          </a>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-gray-100">
        {tabs.map(t => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
                active
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
              <span className={`text-[10px] ${active ? 'text-blue-400' : 'text-gray-400'}`}>{t.sub}</span>
            </button>
          )
        })}
      </div>

      {/* Tab content */}
      <div>
        {tab === 'tutorial'  && <Tutorial />}
        {tab === 'howto'     && <HowTo />}
        {tab === 'reference' && <Reference />}
      </div>
    </div>
  )
}
