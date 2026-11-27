// Standard OpenTelemetry setup, loaded with `node --import ./otel.mjs` before the app.
// Nothing here is Spanlift-specific: every model call gets an OpenTelemetry GenAI span
// (`chat <model>`, token counts) from OpenLLMetry's OpenAI instrumentation (Traceloop).
import { NodeSDK } from '@opentelemetry/sdk-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { OpenAIInstrumentation } from '@traceloop/instrumentation-openai';

export const openaiInstrumentation = new OpenAIInstrumentation({ traceContent: false });

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': process.env.OTEL_SERVICE_NAME || 'assistant' }),
  traceExporter: new OTLPTraceExporter(), // OTEL_EXPORTER_OTLP_ENDPOINT, e.g. http://otel-collector:4318
  instrumentations: [openaiInstrumentation],
});
sdk.start();
globalThis.__openaiInstrumentation = openaiInstrumentation;
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => sdk.shutdown().finally(() => process.exit(0)));
