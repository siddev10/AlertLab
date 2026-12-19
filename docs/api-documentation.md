# AlertLab API — Phase 1

Development base URL: `http://localhost:5000/api`. Responses use JSON.

## GET /health

Checks that the API process can respond. No request body, parameters or authentication are required. This is not a MongoDB connectivity or readiness check.

```powershell
Invoke-RestMethod -Uri http://localhost:5000/api/health
```

**200 OK**

```json
{
  "success": true,
  "message": "AlertLab API is running",
  "data": { "status": "healthy" }
}
```

## Errors

An unmatched route returns **404 Not Found**:

```json
{ "success": false, "message": "Route not found" }
```

The JSON parser runs before routing. Malformed JSON with `Content-Type: application/json` returns **400** (`Malformed JSON`). Oversized JSON returns **413** (`Request body too large`). Unsupported JSON encodings return **415** (`Unsupported media type`). Unexpected errors return **500** (`Internal server error`). All use the same error envelope without stack traces.
