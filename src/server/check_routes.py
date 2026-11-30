from app.main import app

for route in app.routes:
    path = getattr(route, "path", None)

    if not path:
        continue

    if "/queries/" not in path:
        continue

    methods = getattr(route, "methods", set())
    methods_text = ", ".join(sorted(methods))

    print(f"{methods_text:12} {path}")
