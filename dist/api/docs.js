export const openApiSpec = {
    openapi: '3.1.0',
    info: {
        title: 'Ebra AI Call Orchestrator API',
        version: '1.0.0',
        description: 'API surface for orchestrating outbound calls and receiving provider callbacks.',
    },
    servers: [{ url: 'http://localhost:3000' }],
    paths: {
        '/health': {
            get: {
                summary: 'Health check',
                responses: {
                    200: {
                        description: 'Service is healthy.',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        ok: { type: 'boolean' },
                                    },
                                    required: ['ok'],
                                },
                            },
                        },
                    },
                },
            },
        },
        '/calls': {
            post: {
                summary: 'Create call',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/CreateCallInput' },
                        },
                    },
                },
                responses: {
                    201: {
                        description: 'Call created',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Call' },
                            },
                        },
                    },
                    400: {
                        description: 'Validation error',
                    },
                },
            },
            get: {
                summary: 'List calls',
                parameters: [
                    {
                        name: 'status',
                        in: 'query',
                        schema: { $ref: '#/components/schemas/CallStatus' },
                        description: 'Filter by call status',
                    },
                    {
                        name: 'limit',
                        in: 'query',
                        schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
                        description: 'Maximum number of calls to return',
                    },
                    {
                        name: 'offset',
                        in: 'query',
                        schema: { type: 'integer', minimum: 0, default: 0 },
                        description: 'Number of calls to skip before collecting results',
                    },
                ],
                responses: {
                    200: {
                        description: 'Calls result set',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        items: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Call' },
                                        },
                                        limit: { type: 'integer' },
                                        offset: { type: 'integer' },
                                        total: { type: 'integer' },
                                    },
                                    required: ['items', 'limit', 'offset', 'total'],
                                },
                            },
                        },
                    },
                },
            },
        },
        '/calls/{id}': {
            get: {
                summary: 'Fetch call by id',
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                responses: {
                    200: {
                        description: 'Call details',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Call' },
                            },
                        },
                    },
                    404: {
                        description: 'Call not found',
                    },
                },
            },
            patch: {
                summary: 'Update a pending call',
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        schema: { type: 'string', format: 'uuid' },
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/UpdateCallInput' },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Updated call',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/Call' },
                            },
                        },
                    },
                    400: { description: 'Validation error' },
                    404: { description: 'Call not found' },
                    409: { description: 'Call is not pending and cannot be updated' },
                },
            },
        },
        '/callbacks/call-status': {
            post: {
                summary: 'Provider status callback',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/ProviderCallback' },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Callback accepted',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: { ok: { type: 'boolean' } },
                                    required: ['ok'],
                                },
                            },
                        },
                    },
                    400: { description: 'Validation error' },
                    401: { description: 'Invalid signature' },
                    404: { description: 'Call not found' },
                },
            },
        },
        '/metrics': {
            get: {
                summary: 'Call metrics',
                responses: {
                    200: {
                        description: 'Aggregated counters across call statuses',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        pending: { type: 'integer' },
                                        inProgress: { type: 'integer' },
                                        completed: { type: 'integer' },
                                        failed: { type: 'integer' },
                                        expired: { type: 'integer' },
                                        total: { type: 'integer' },
                                    },
                                    required: ['pending', 'inProgress', 'completed', 'failed', 'expired', 'total'],
                                },
                            },
                        },
                    },
                },
            },
        },
        '/metrics/prometheus': {
            get: {
                summary: 'Prometheus metrics',
                responses: {
                    200: {
                        description: 'Plain text metrics compatible with Prometheus',
                        content: {
                            'text/plain': {
                                schema: { type: 'string' },
                            },
                        },
                    },
                },
            },
        },
    },
    components: {
        schemas: {
            CallStatus: {
                type: 'string',
                enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'EXPIRED'],
            },
            Call: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    to: { type: 'string' },
                    scriptId: { type: 'string' },
                    metadata: {
                        type: 'object',
                        additionalProperties: true,
                        nullable: true,
                    },
                    status: { $ref: '#/components/schemas/CallStatus' },
                    attempts: { type: 'integer' },
                    lastError: { type: 'string', nullable: true },
                    createdAt: { type: 'string', format: 'date-time' },
                    startedAt: { type: 'string', format: 'date-time', nullable: true },
                    endedAt: { type: 'string', format: 'date-time', nullable: true },
                    providerCallId: { type: 'string', nullable: true },
                    durationSec: { type: 'integer', nullable: true },
                },
                required: ['id', 'to', 'scriptId', 'status', 'attempts', 'createdAt'],
            },
            CreateCallInput: {
                type: 'object',
                properties: {
                    to: { type: 'string', minLength: 5 },
                    scriptId: { type: 'string', minLength: 1 },
                    metadata: { type: 'object', additionalProperties: true },
                },
                required: ['to', 'scriptId'],
            },
            UpdateCallInput: {
                type: 'object',
                properties: {
                    to: { type: 'string', minLength: 5 },
                    scriptId: { type: 'string', minLength: 1 },
                    metadata: { type: 'object', additionalProperties: true },
                },
                additionalProperties: false,
            },
            ProviderCallback: {
                type: 'object',
                properties: {
                    callId: { type: 'string' },
                    status: {
                        type: 'string',
                        enum: ['COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER'],
                    },
                    durationSec: { type: 'integer', minimum: 0 },
                    completedAt: { type: 'string', format: 'date-time' },
                },
                required: ['callId', 'status'],
            },
        },
    },
};
