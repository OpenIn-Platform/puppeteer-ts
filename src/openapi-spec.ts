/**
 * OpenAPI 3.0 document for Swagger UI and programmatic clients.
 */
export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Courtsee Puppeteer Service',
    version: '1.0.0',
    description:
      'Microservice for Courtsee browser login and capturing the HLS (m3u8) URL from a watch page. ' +
      'All operational routes require `Authorization: Bearer <PUPPETEER_SERVICE_SECRET>`.',
  },
  tags: [
    {
      name: 'Puppeteer',
      description: 'Courtsee automation',
    },
    {
      name: 'Meta',
      description: 'Service metadata',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'PUPPETEER_SERVICE_SECRET',
        description: 'Shared secret configured on the service; same value the backend sends.',
      },
    },
    schemas: {
      ErrorMessage: {
        type: 'object',
        properties: {
          message: { type: 'string' },
        },
        required: ['message'],
      },
      ExtractCourtseeVideoRequest: {
        type: 'object',
        properties: {
          url: {
            type: 'string',
            format: 'uri',
            description: 'Courtsee watch page URL (e.g. https://courtsee.com/watch/…)',
          },
        },
        required: ['url'],
      },
    },
  },
  paths: {
    '/openapi.json': {
      get: {
        tags: ['Meta'],
        summary: 'OpenAPI document (JSON)',
        description: 'Machine-readable API specification.',
        responses: {
          '200': {
            description: 'OpenAPI 3.0 JSON document',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/puppeteer/login': {
      post: {
        tags: ['Puppeteer'],
        summary: 'Log in to Courtsee',
        description:
          'Opens a headless browser, completes login if needed, and stores cookies in process memory for `extract-courtsee-video`.',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description:
              'Login outcome (JSON string body): e.g. `Login successful`, `Already logged in`, or `Failed to login`.',
            content: {
              'application/json': {
                schema: {
                  type: 'string',
                  examples: ['Login successful', 'Already logged in', 'Failed to login'],
                },
              },
            },
          },
          '401': {
            description: 'Missing or invalid Bearer token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorMessage' },
              },
            },
          },
        },
      },
    },
    '/puppeteer/extract-courtsee-video': {
      post: {
        tags: ['Puppeteer'],
        summary: 'Extract m3u8 URL from a Courtsee video page',
        description:
          'Navigates to the watch URL (with session cookies) and returns the first intercepted `stream_0/stream.m3u8` request URL.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ExtractCourtseeVideoRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Playback URL (JSON string body)',
            content: {
              'application/json': {
                schema: {
                  type: 'string',
                  format: 'uri',
                  example:
                    'https://recordings.courtsee.com/example-id/stream_0/stream.m3u8',
                },
              },
            },
          },
          '400': {
            description: 'Request body missing or invalid `url`',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorMessage' },
              },
            },
          },
          '401': {
            description: 'Missing or invalid Bearer token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorMessage' },
              },
            },
          },
          '500': {
            description: 'Extraction failed (e.g. timeout waiting for m3u8)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorMessage' },
              },
            },
          },
        },
      },
    },
  },
};
