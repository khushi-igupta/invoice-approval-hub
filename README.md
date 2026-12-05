# Invoice Approval Hub

Invoice Approval Hub is a functional React and Python application built for the
Paytm Hackathon. The React frontend calls Python `InvoiceHub` methods directly
through generated Graftcode JavaScript bindings. It does not use REST routes,
HTTP fetch calls, DTO classes, or a hand-written API integration layer.

## Features

- Submit invoices
- List and filter invoices
- Match invoices against purchase orders
- Detect vendor, amount, receipt, and duplicate issues
- Apply role-based approval thresholds
- Approve or reject invoices with a decision reason
- View pending-invoice totals

## Project Structure

- `invoice-approval-hub/frontend/`: React and Vite frontend
- `invoice-approval-hub/invoice-service/`: Python invoice service
- `py-energy-service/`: Additional Python Graftcode experiment
- `react-hello-world/`: Additional React Graftcode experiment

## Prerequisites

- Docker Desktop running
- Node.js 20 or later
- npm
- A supported modern browser

## Quick Start

Run all commands from the repository root.

### 1. Start the invoice service

```powershell
docker build -t invoice-approval-service ./invoice-approval-hub/invoice-service
docker run --rm --name invoice-approval-service -p 80:80 invoice-approval-service
```

Keep the Docker terminal open. Graftcode exposes the Python module at
`ws://localhost/ws`.

To stop the service later:

```powershell
docker stop invoice-approval-service
```

### 2. Start the frontend

Open a second terminal in the repository root:

```powershell
cd invoice-approval-hub\frontend
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.
If port 80 is already occupied, stop the process using that port or map a free
host port and update `GraftConfig.host` in
`invoice-approval-hub/frontend/src/App.jsx` accordingly.

## Graftcode Integration

The frontend imports `InvoiceHub` and `GraftConfig` from
`@graft/pypi-invoice-service`:

```jsx
import { InvoiceHub, GraftConfig } from "@graft/pypi-invoice-service";
GraftConfig.host = "ws://localhost/ws";
```

Graftcode generates JavaScript methods for the Python `InvoiceHub` class.
Frontend calls such as `InvoiceHub.listInvoices("ALL")` invoke the corresponding
Python static method `list_invoices("ALL")` through the Graftcode runtime.
The Docker container hosts the Python module with:

```dockerfile
CMD ["gg", "--modules", "./invoice_service/"]
```

The generated package is already declared in
`invoice-approval-hub/frontend/package.json`. The frontend also sets the local
Graftcode WebSocket host before its first backend call.

## Demonstration Workflow

1. Start the Docker invoice service.
2. Start the Vite frontend.
3. Select one of the seeded invoices.
4. Run matching.
5. Approve the invoice using the role required for its amount.
6. Submit a new invoice and repeat the matching and approval workflow.
7. Create a rejection with a reason to demonstrate the alternate result.

## Frontend Verification

From `invoice-approval-hub/frontend`:

```powershell
npm ci
npm run build
npm run lint
```

## Environment and Secret Protection

Do not commit Graftcode project keys, credentials, API keys, or other secrets.
Keep secret-bearing configuration in ignored local environment or Graftcode
configuration files. Never commit real credentials in an example file.
