// Copyright The OpenTelemetry Authors
// SPDX-License-Identifier: Apache-2.0
// Modified by Spanlift (2026): passes ASSISTANT_URL to the page (link to the shop assistant); Geist fonts;
// light/dark theme set before first paint (same rule and storage key as the Spanlift console).

import Document, { DocumentContext, Html, Head, Main, NextScript } from 'next/document';
import { ServerStyleSheet } from 'styled-components';
import {context, propagation} from "@opentelemetry/api";

const {
  ENV_PLATFORM,
  WEB_OTEL_SERVICE_NAME,
  PUBLIC_OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
  PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT,
  OTEL_COLLECTOR_HOST,
  ASSISTANT_URL,
} = process.env;

const themeScript = `(function(){var d=document.documentElement,q=new URLSearchParams(location.search).get('theme'),t;try{t=q||localStorage.getItem('spanlift-theme');if(q==='dark'||q==='light')localStorage.setItem('spanlift-theme',q)}catch(e){}d.dataset.theme=t==='dark'||t==='light'?t:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')})();`;

export default class MyDocument extends Document<{ envString: string }> {
  static async getInitialProps(ctx: DocumentContext) {
    const sheet = new ServerStyleSheet();
    const originalRenderPage = ctx.renderPage;

    try {
      ctx.renderPage = () =>
        originalRenderPage({
          enhanceApp: App => props => sheet.collectStyles(<App {...props} />),
        });

      const initialProps = await Document.getInitialProps(ctx);
      const baggage = propagation.getBaggage(context.active());
      const isSyntheticRequest = baggage?.getEntry('synthetic_request')?.value === 'true';

      const otlpTracesEndpoint = isSyntheticRequest
          ? `http://${OTEL_COLLECTOR_HOST}:4318/v1/traces`
          : PUBLIC_OTEL_EXPORTER_OTLP_TRACES_ENDPOINT;

      const otlpLogsEndpoint = isSyntheticRequest
          ? `http://${OTEL_COLLECTOR_HOST}:4318/v1/logs`
          : PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT;

      const envString = `
        window.ENV = {
          NEXT_PUBLIC_PLATFORM: '${ENV_PLATFORM}',
          NEXT_PUBLIC_OTEL_SERVICE_NAME: '${WEB_OTEL_SERVICE_NAME}',
          NEXT_PUBLIC_OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: '${otlpTracesEndpoint}',
          NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: '${otlpLogsEndpoint}',
          IS_SYNTHETIC_REQUEST: '${isSyntheticRequest}',
          NEXT_PUBLIC_ASSISTANT_URL: '${(ASSISTANT_URL || '').replace(/['"\\<>]/g, '')}',
        };`;
      return {
        ...initialProps,
        styles: [initialProps.styles, sheet.getStyleElement()],
        envString,
      };
    } finally {
      sheet.seal();
    }
  }

  render() {
    return (
      <Html lang="en">
        <Head>
          <meta name="theme-color" media="(prefers-color-scheme: light)" content="#FDFCFC" />
          <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0A0A0B" />
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          <link
            href="https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400..600&display=swap"
            rel="stylesheet"
          />
          {/* Same rule as the Spanlift console: ?theme= first, then the saved choice, then the system setting. */}
          <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        </Head>
        <body>
          <Main />
          <script dangerouslySetInnerHTML={{ __html: this.props.envString }}></script>
          <NextScript />
        </body>
      </Html>
    );
  }
}
