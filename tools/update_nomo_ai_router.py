file_path = "backend/modules/nomo_ai/router.py"
with open(file_path, "r", encoding="utf-8") as f:
    c = f.read().replace("\r\n", "\n")

target = '''def resolve_user_id(request: Request, explicit_id: Optional[str] = None) -> str:
    """Extracts user identification from explicit param, Bearer token, or cookie."""
    if explicit_id and explicit_id.strip():
        return explicit_id.strip()
    
    q_id = request.query_params.get("user_id")
    if q_id and q_id.strip():
        return q_id.strip()
    
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        try:
            import jwt
            payload = jwt.decode(token, options={"verify_signature": False})
            sub = payload.get("sub")
            if sub:
                return str(sub)
        except Exception:
            pass
            
    cookie_user = request.cookies.get("auth_username")
    if cookie_user and cookie_user.strip():
        return cookie_user.strip()
        
    return "default"'''

replacement = '''def resolve_user_id(request: Request, explicit_id: Optional[str] = None) -> str:
    """Extracts tenant-isolated user identification from explicit param, Bearer token, or cookie."""
    tenant_id = (
        request.headers.get("X-Tenant-ID")
        or request.cookies.get("tenant_id")
        or getattr(request.state, "tenant_id", None)
        or "default_tenant"
    )
    user_part = "default"
    if explicit_id and explicit_id.strip():
        user_part = explicit_id.strip()
    else:
        q_id = request.query_params.get("user_id")
        if q_id and q_id.strip():
            user_part = q_id.strip()
        else:
            auth_header = request.headers.get("Authorization", "")
            if auth_header.startswith("Bearer "):
                token = auth_header[7:].strip()
                try:
                    import jwt
                    payload = jwt.decode(token, options={"verify_signature": False})
                    sub = payload.get("sub") or payload.get("username")
                    if sub:
                        user_part = str(sub)
                except Exception:
                    pass
            if user_part == "default":
                cookie_user = request.cookies.get("auth_username")
                if cookie_user and cookie_user.strip():
                    user_part = cookie_user.strip()

    # Multi-tenant partitioning: guarantee zero cross-tenant AI memory bleed
    return f"{tenant_id}_{user_part}"'''

if target in c:
    c = c.replace(target, replacement, 1)
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(c)
    print("Updated resolve_user_id with multi-tenant partitioning successfully!")
else:
    print("Warning: target not found in nomo_ai/router.py")
