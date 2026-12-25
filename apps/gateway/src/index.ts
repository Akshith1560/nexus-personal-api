import { createGatewayApp } from "./app.js";

const app = createGatewayApp();

export { createGatewayApp } from "./app.js";
export { parseGatewayConfig, type GatewayConfig } from "./config.js";
export {
  CONTRACT_ROUTES,
  matchContractRoute,
  type ContractRoute,
  type HttpMethod,
} from "./contract.js";
export {
  INBOUND_HEADER_ALLOWLIST,
  OUTBOUND_HEADER_ALLOWLIST,
  buildClientHeaders,
  buildUpstreamHeaders,
} from "./headers.js";

export default app;
