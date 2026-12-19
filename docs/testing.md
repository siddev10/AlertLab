# Phase 1 verification

Verified on Windows using Node.js 24.14.0 and npm 11.9.0, 19 December 2026.

## Automated API tests

Run `npm.cmd test` from the root. Vitest runs once. [The suite](../server/tests/health.test.js) passes the Express app to Supertest, which manages its own temporary listener. No MongoDB or separately started service is required.

| Case                                 | Verified result                                                         |
| ------------------------------------ | ----------------------------------------------------------------------- |
| GET /api/health without a database   | Passed: HTTP 200                                                        |
| Health JSON contract                 | Passed: JSON content type and exact success, message and healthy status |
| GET /api/missing                     | Passed: HTTP 404 and Route not found envelope                           |
| POST /api/health with malformed JSON | Passed: HTTP 400 and Malformed JSON envelope before routing             |

Result: **1 file passed, 4 tests passed**. The malformed request tests middleware, not a supported POST operation.

## Live checks

1. Run `npm.cmd run dev` in one terminal. In another, run the following:

   ```powershell
   Invoke-WebRequest -UseBasicParsing http://localhost:5000/api/health
   Invoke-WebRequest -UseBasicParsing http://localhost:5173/
   ```

   Both returned HTTP 200. A health request with the configured browser origin also returned the corresponding CORS allow-origin header.

2. Open the client. The live API produced **Connected**. In a browser check, delaying and aborting a health request produced **Checking…** with Retry disabled, then **Disconnected**. Removing the interception and clicking Retry restored **Connected**. To reproduce manually, block the health URL in browser developer tools, retry, unblock it and retry again.
3. Browser document width matched viewport width at 320, 375, 640 and 1280 CSS pixels. These were manual browser checks, not part of the automated suite.
4. Stop development and run `npm.cmd start` with `NODE_ENV=production`. The API returned HTTP 200 without Nodemon.

## Dependency review

The initial audit flagged two moderate findings through Nodemon 3.1.14 and minimatch 10.2.6. Nodemon is pinned to 3.1.11, which resolves minimatch 3.1.5. The final `npm.cmd audit` reported zero vulnerabilities. Recheck the dependency chain when updating Nodemon.

Future simulation unit tests should use explicit virtual times. Keep any future database integration suite separate from the process-health tests.
