
- Keep API transport configuration in the integration layer, not in AppLayout; the shared layout must not expose a backend URL editor.
- The FastAPI base URL comes from `VITE_MLOPS_API_URL` in the root `.env`, read only via `getApiBaseUrl()` in `src/lib/mlops.ts`; never reintroduce localStorage-based URL config.
- Treat the root backend-integration prompt as a specification for separately hosted Python services, not as evidence that those services are deployed or connected.
