export const renderAsJson = (_args: unknown, value: unknown) => [{ type: 'text', text: JSON.stringify(value) }]

export const projectRecordSchema = {
  type: 'object',
  properties: {
    slug: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    starred: { type: 'boolean' },
    archived: { type: 'boolean' },
    createdAt: { type: 'string' },
  },
  required: ['slug', 'name', 'createdAt'],
}
