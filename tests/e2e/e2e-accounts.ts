/** Shared by the test API and the test website. */
export const E2E_INTERNAL_TOKEN = "e2e-int-2f7b4d9a1c6e3f8b5a2d7c4e9f1b6a3d";

/** Test-only accounts, created in the throwaway e2e database by api-server.ts. */
export const E2E = {
  owner: { email: "proprio@e2e.test", password: "mot-de-passe-e2e-proprio", totpSecret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" },
  staff: { email: "equipe@e2e.test", password: "temporaire-e2e-equipe" },
};
