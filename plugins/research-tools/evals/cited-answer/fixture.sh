#!/usr/bin/env bash
set -euo pipefail
git init -q -b main
git config user.name Fixture
git config user.email fixture@example.com
mkdir -p src docs
cat > src/client.ts <<'EOF'
import { retryPolicy } from "./retry";

export async function charge(request: () => Promise<Response>): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await request();
    if (response.ok || attempt >= retryPolicy.maxAttempts) return response;
  }
}
EOF
printf 'export const retryPolicy = {\n  maxAttempts: 5,\n};\n' > src/retry.ts
printf '# Payments\n\nFailed charges are retried up to 5 times.\n' > docs/payments.md
git add . && git commit -qm "Add payment retries"
printf 'export const retryPolicy = {\n  maxAttempts: 3,\n};\n' > src/retry.ts
git commit -qam "Lower retries to 3: the provider locks a card after 4 failed attempts"
