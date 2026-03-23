import argparse
import json
import os
import sys
from substack import Api
from substack.post import Post

def get_api(email, password, pub_url, cookies=None):
    if cookies:
        # Use cookies if available (Magic Link bypass)
        return Api(cookies_string=cookies, publication_url=pub_url)
    return Api(email=email, password=password, publication_url=pub_url)

def get_drafts(api):
    try:
        drafts = api.get_drafts()
        return {"success": True, "drafts": drafts}
    except Exception as e:
        return {"success": False, "error": str(e)}

def create_draft(api, title, subtitle, markdown_content):
    try:
        user_id = api.get_user_id()
        # Initialize Post object
        post = Post(title=title, subtitle=subtitle, user_id=user_id)
        # Use add(content) which usually handles markdown or blocks in these libraries
        # Or manually create the draft body if add_markdown is missing
        if hasattr(post, 'add_markdown'):
             post.add_markdown(markdown_content)
        elif hasattr(post, 'from_markdown'):
             # If it's an instance method, it might be what we need
             post.from_markdown(markdown_content)
        else:
             # Fallback: Just add as text block if possible
             post.add(markdown_content)
             
        draft = api.post_draft(post.get_draft())
        return {"success": True, "draft": draft}
    except Exception as e:
        import traceback
        return {"success": False, "error": str(e), "traceback": traceback.format_exc()}

def publish(api, draft_id):
    try:
        # Step 1: Prepublish
        api.prepublish_draft(draft_id)
        # Step 2: Publish
        result = api.publish_draft(draft_id)
        return {"success": True, "result": result}
    except Exception as e:
        return {"success": False, "error": str(e)}

def main():
    parser = argparse.ArgumentParser(description="Substack Uplink Python Bridge")
    parser.add_argument("--action", required=True, choices=["get-drafts", "create-draft", "publish"])
    parser.add_argument("--email")
    parser.add_argument("--password")
    parser.add_argument("--cookies")
    parser.add_argument("--pub-url", required=True)
    
    # For create-draft
    parser.add_argument("--title")
    parser.add_argument("--subtitle")
    parser.add_argument("--md-file")
    
    # For publish
    parser.add_argument("--draft-id")

    args = parser.parse_args()

    api = get_api(args.email, args.password, args.pub_url, cookies=args.cookies)

    if args.action == "get-drafts":
        result = get_drafts(api)
    elif args.action == "create-draft":
        if not args.md_file or not os.path.exists(args.md_file):
            result = {"success": False, "error": "Markdown file missing"}
        else:
            with open(args.md_file, "r") as f:
                content = f.read()
            result = create_draft(api, args.title, args.subtitle, content)
    elif args.action == "publish":
        if not args.draft_id:
            result = {"success": False, "error": "Draft ID missing"}
        else:
            result = publish(api, args.draft_id)
    else:
        result = {"success": False, "error": "Unknown action"}

    print(json.dumps(result))

if __name__ == "__main__":
    main()
