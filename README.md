# substack-uplink

**ASCII-First Substack Publishing Terminal**

A terminal-based Substack publisher that bypasses the "Magic Link" authentication using cookie-based sessions. Designed for developers who want to publish Markdown articles to Substack programmatically.

```
╔══════════════════════════════════════════════════════════════════════════════╗
║  SUBSTACK UPLINK TERMINAL                                  v0.1.0            ║
╠══════════════════════════════════════════════════════════════════════════════╣
║  [A] Dashboard  [B] Settings  [X] Quit                                      ║
╠══════════════════════════════════════════════════════════════════════════════╣
║  STATUS: Connected                                                          ║
║                                                                             ║
║  LOCAL WORKSPACE                         REMOTE DRAFTS                      ║
║  ───────────────                         ─────────────                      ║
║  File: article.md                         1. Draft One [E]                  ║
║  Size: 4.2 KB                            2. Draft Two [E]                   ║
║  Img : 2 detected                        3. Draft Three [E]                 ║
║                                                                             ║
║  [S] Sync Local to Draft                 [L] Load Remote Draft              ║
║                                                                             ║
╠══════════════════════════════════════════════════════════════════════════════╣
║  [D] Save as Draft         [V] Preview Link        [P] EXECUTE PUBLISH      ║
╚══════════════════════════════════════════════════════════════════════════════╝
```

## Features

- **Cookie-Based Auth**: Bypass Substack's "Magic Link" by extracting your session cookie from an authenticated browser
- **Markdown Native**: Write in Markdown, publish to Substack automatically
- **ASCII Interface**: Control via HTTP API with ASCII terminal UI
- **ASCII World Compatible**: Integrates with the [ASCII World Manager](https://github.com/your-username/ascii-world)
- **Bun-Powered**: Fast TypeScript server with Python bridge

## Quick Start

### 1. Clone & Setup

```bash
git clone https://github.com/your-username/substack-uplink.git
cd substack-uplink

# Create Python virtual environment
python3 -m venv .venv
source .venv/bin/activate  # or `.venv\Scripts\activate` on Windows
pip install -r requirements.txt
```

### 2. Get Your Substack Cookie

Since Substack doesn't have an official API, we use your browser session:

1. Open Substack.com in your browser and log in
2. Press `F12` to open Developer Tools
3. Go to **Application** → **Cookies** → `https://substack.com`
4. Find the cookie named `substack.sid`
5. Copy its **Value** (starts with `s%3A...`)

### 3. Configure Secrets

```bash
cp secrets.example.json secrets.json
```

Edit `secrets.json` with your details:

```json
{
  "substack_sid": "s%3AYOUR_COOKIE_VALUE_HERE",
  "publication_url": "https://yourpublication.substack.com",
  "email": "your-email@example.com"
}
```

### 4. Run the Terminal

```bash
# Start the ASCII server
bun run src/bun/server.ts
```

The terminal will be available at `http://localhost:3424`

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/view` | GET | Get current ASCII terminal view |
| `/control` | POST | Execute a control action |
| `/health` | GET | Health check |

### Control Actions

Send a POST request with `{"label": "X"}` where X is:

| Label | Action |
|-------|--------|
| `S` | Scan local workspace for .md files |
| `L` | Load remote drafts from Substack |
| `D` | Upload current file as draft |
| `P` | Publish current draft |
| `B` | Open settings |
| `X` | Quit |

### Example: Publish an Article

```bash
# 1. Place your markdown file in the project directory
cp ~/my-article.md ./article.md

# 2. Sync local file
curl -X POST -H "Content-Type: application/json" \
  -d '{"label": "S"}' http://localhost:3424/control

# 3. Upload as draft
curl -X POST -H "Content-Type: application/json" \
  -d '{"label": "D"}' http://localhost:3424/control

# 4. Publish
curl -X POST -H "Content-Type: application/json" \
  -d '{"label": "P"}' http://localhost:3424/control
```

## Python Bridge (CLI)

You can also use the Python bridge directly:

```bash
# Get drafts
.venv/bin/python src/python/substack_bridge.py \
  --action get-drafts \
  --cookies "substack.sid=YOUR_COOKIE" \
  --pub-url "https://yourpub.substack.com"

# Create draft from markdown
.venv/bin/python src/python/substack_bridge.py \
  --action create-draft \
  --title "My Article" \
  --subtitle "A subtitle" \
  --md-file ./article.md \
  --cookies "substack.sid=YOUR_COOKIE" \
  --pub-url "https://yourpub.substack.com"

# Publish a draft
.venv/bin/python src/python/substack_bridge.py \
  --action publish \
  --draft-id 123456 \
  --cookies "substack.sid=YOUR_COOKIE" \
  --pub-url "https://yourpub.substack.com"
```

## ASCII World Integration

substack-uplink is designed to work with the ASCII World Manager. Register it as a managed project:

```bash
curl -X POST -H "Content-Type: application/json" \
  -d '{"path": "/path/to/substack-uplink", "port": 3424}' \
  http://localhost:3422/projects
```

Then control it through the manager's unified interface.

## Security Notes

- **Never commit `secrets.json`** - it contains your session cookie
- The cookie provides full access to your Substack account
- Sessions typically last 30-90 days unless you log out
- If you revoke the session in Substack, you'll need to extract a new cookie

## Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   ASCII UI      │────▶│   Bun Server     │────▶│  Python Bridge  │
│   (3424)        │     │   (TypeScript)   │     │  (substack-api) │
└─────────────────┘     └──────────────────┘     └─────────────────┘
                                                         │
                                                         ▼
                                                ┌─────────────────┐
                                                │  Substack API   │
                                                │  (Unofficial)   │
                                                └─────────────────┘
```

## Requirements

- **Bun** >= 1.0.0
- **Python** >= 3.10
- A Substack account with an active session

## License

MIT License - see [LICENSE](LICENSE)

## Acknowledgments

- [python-substack](https://pypi.org/project/python-substack/) - Unofficial Substack API wrapper
- Built for the [ASCII World](https://github.com/your-username/ascii-world) ecosystem

---

*Publish from the terminal. The way it should be.*
