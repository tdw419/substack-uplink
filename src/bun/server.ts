import { serve, spawn } from "bun";
import { readFileSync, existsSync, statSync, readdirSync, writeFileSync } from "fs";
import { join, resolve } from "path";

export type AppState = 'DASHBOARD' | 'SETTINGS';

export class StateManager {
    public currentState: AppState = 'DASHBOARD';
    private bindings: any;
    public mockData: any = {
        app_status: "Initialized",
        current_file: "None",
        file_size: "0 KB",
        img_count: "0",
        draft_1: "No drafts found",
        draft_2: "--",
        draft_3: "--",
        target_name: "None",
        target_title: "Untitled",
        user_email: "timothywhittaker@example.com",
        pub_url: "https://timothywhittaker.substack.com",
        workspace_path: "/home/jericho/zion/projects/substack_publish/substack_publish",
        app_version: "0.1.0"
    };

    private pythonPath: string;
    private bridgePath: string;

    constructor() {
        const bindingsPath = join(import.meta.dir, '..', 'ascii', 'bindings.json');
        this.bindings = JSON.parse(readFileSync(bindingsPath, 'utf8'));
        
        // Setup Python bridge paths
        this.pythonPath = join(import.meta.dir, '..', '..', '.venv', 'bin', 'python');
        this.bridgePath = join(import.meta.dir, '..', 'python', 'substack_bridge.py');
    }

    private async callSubstackBridge(args: string[]): Promise<any> {
        try {
            const secretsPath = join(import.meta.dir, '..', '..', 'secrets.json');
            let cookies = "";
            if (existsSync(secretsPath)) {
                const secrets = JSON.parse(readFileSync(secretsPath, 'utf8'));
                cookies = secrets.substack_sid || "";
            }

            const finalArgs = [...args];
            if (cookies) {
                // Ensure cookies are prefixed correctly for the library
                const cookieStr = cookies.startsWith("substack.sid=") ? cookies : "substack.sid=" + cookies;
                finalArgs.push("--cookies", cookieStr);
            }

            console.log("Calling bridge with args:", finalArgs);
            const process = spawn({
                cmd: [this.pythonPath, this.bridgePath, ...finalArgs],
                stdout: "pipe",
                stderr: "pipe"
            });
            
            const output = await new Response(process.stdout).text();
            
            if (output) {
                console.log("Bridge output:", output);
                return JSON.parse(output.trim());
            } else {
                const errorOutput = await new Response(process.stderr).text();
                console.error("Bridge error:", errorOutput);
                return { success: false, error: errorOutput || "No output from bridge" };
            }
        } catch (error) {
            console.error("Bridge call failed:", error);
            return { success: false, error: String(error) };
        }
    }

    public async handleAction(label: string): Promise<{ success: boolean; action?: string; error?: string }> {
        const stateTransitions = this.bindings.stateTransitions[this.currentState];

        if (stateTransitions && stateTransitions[label]) {
            this.currentState = stateTransitions[label] as AppState;
            return { success: true, action: "goto_" + this.currentState.toLowerCase() };
        }

        // Handle functional labels
        const binding = this.bindings.bindings.find((b: any) => b.label === label);
        if (binding) {
            console.log("Executing action: " + binding.action);
            
            if (binding.action === 'sync_local') {
                return await this.syncLocalDrafts();
            } else if (binding.action === 'publish' || binding.action === 'save_draft') {
                return await this.publishDraft();
            } else if (binding.action === 'load_remote') {
                return await this.refreshDrafts();
            }

            return { success: true, action: binding.action };
        }

        return { success: false, error: "No action for label [" + label + "] in state " + this.currentState };
    }

    private async refreshDrafts(): Promise<{ success: boolean; action: string; error?: string }> {
        this.mockData.app_status = "Refreshing...";
        const result = await this.callSubstackBridge([
            "--action", "get-drafts",
            "--pub-url", this.mockData.pub_url
        ]);

        if (result.success) {
            const drafts = result.drafts || [];
            this.mockData.draft_1 = (drafts[0]?.draft_title || drafts[0]?.title || "Untitled").substring(0, 25);
            this.mockData.draft_2 = (drafts[1]?.draft_title || drafts[1]?.title || "--").substring(0, 25);
            this.mockData.draft_3 = (drafts[2]?.draft_title || drafts[2]?.title || "--").substring(0, 25);
            this.mockData.app_status = "Connected";
            return { success: true, action: 'load_remote' };
        }

        this.mockData.app_status = "Auth Error";
        return { success: false, action: 'load_remote', error: result.error };
    }

    private async syncLocalDrafts(): Promise<{ success: boolean; action: string; error?: string }> {
        this.mockData.app_status = "Scanning...";
        // Scan workspace for newest .md file
        try {
            const files = readdirSync(this.mockData.workspace_path)
                .filter(f => f.endsWith('.md'))
                .map(f => ({ name: f, time: statSync(join(this.mockData.workspace_path, f)).mtime.getTime() }))
                .sort((a, b) => b.time - a.time);

            if (files.length > 0) {
                const target = files[0].name;
                this.mockData.current_file = target;
                this.mockData.target_name = target;
                this.mockData.file_size = (statSync(join(this.mockData.workspace_path, target)).size / 1024).toFixed(1) + " KB";
                this.mockData.app_status = "Local Ready";
                return { success: true, action: 'sync_local' };
            }
            this.mockData.app_status = "No MD Files";
            return { success: false, action: 'sync_local', error: "No markdown files found in workspace" };
        } catch (e) {
            return { success: false, action: 'sync_local', error: String(e) };
        }
    }

    private async publishDraft(): Promise<{ success: boolean; action: string; error?: string }> {
        if (this.mockData.current_file === "None") {
            return { success: false, action: 'publish', error: "Select a local file first [S]" };
        }
        
        this.mockData.app_status = "Uploading...";
        const result = await this.callSubstackBridge([
            "--action", "create-draft",
            "--title", this.mockData.target_title || this.mockData.current_file,
            "--subtitle", "Published via ASCII World",
            "--md-file", join(this.mockData.workspace_path, this.mockData.current_file),
            "--pub-url", this.mockData.pub_url
        ]);

        if (result.success) {
            this.mockData.app_status = "Draft Created";
            return { success: true, action: 'publish' };
        }

        this.mockData.app_status = "Upload Failed";
        return { success: false, action: 'publish', error: result.error };
    }

    public getState(): AppState {
        return this.currentState;
    }

    public getData(): Record<string, any> {
        return this.mockData;
    }
}

class AsciiGenerator {
    render(state: string, data: Record<string, any>): string {
        const templatePath = join(import.meta.dir, '..', 'ascii', 'states', state.toLowerCase() + ".ascii");
        if (!existsSync(templatePath)) {
            return "Template not found: " + templatePath;
        }
        let template = readFileSync(templatePath, 'utf8');

        for (const [key, value] of Object.entries(data)) {
            template = template.replace(new RegExp("{{" + key + "}}", 'g'), String(value));
        }

        return template;
    }
}

const stateManager = new StateManager();
const asciiGenerator = new AsciiGenerator();
const PORT = 3424;

console.log("Starting Substack Uplink on port " + PORT + "...");

serve({
    port: PORT,
    async fetch(req) {
        const url = new URL(req.url);
        const path = url.pathname;

        const headers = {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        };

        if (req.method === "OPTIONS") {
            return new Response(null, { headers });
        }

        if (path === "/health") {
            return new Response(JSON.stringify({ status: "healthy", port: PORT }), { headers });
        }

        if (path === "/view" && req.method === "GET") {
            const ascii = asciiGenerator.render(stateManager.getState(), stateManager.getData());

            if (req.headers.get("accept")?.includes("application/json")) {
                return new Response(JSON.stringify({
                    state: stateManager.getState(),
                    view: ascii,
                    context: stateManager.getData()
                }), { headers });
            }

            return new Response(ascii, { headers: { ...headers, 'Content-Type': 'text/plain' } });
        }

        if (path === "/control" && req.method === "POST") {
            const body = await req.json();
            const result = await stateManager.handleAction(body.label);

            if (result.success) {
                return new Response(JSON.stringify({
                    status: 'ok',
                    state: stateManager.getState(),
                    action: result.action
                }), { headers });
            } else {
                return new Response(JSON.stringify({ error: result.error }), { status: 400, headers });
            }
        }

        return new Response(JSON.stringify({ error: "Not found: " + path }), { status: 404, headers });
    }
});

console.log("+ Substack Uplink running at http://localhost:" + PORT);
