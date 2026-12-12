// Connection metadata only. Each provider's own service terms apply.
globalThis.RECIPES = [
  {
    id: 'microsoft-learn', name: 'Microsoft Learn', category: 'Documentation',
    description: 'Search Microsoft guides and code samples.',
    transport: 'http', url: 'https://learn.microsoft.com/api/mcp', auth: 'none',
    note: 'No account needed. Try asking for a Microsoft Learn guide to building a first web app.',
    docs: 'https://learn.microsoft.com/en-us/training/support/mcp'
  },
  {
    id: 'github', name: 'GitHub', category: 'Development',
    description: 'Explore repositories, issues and pull requests.',
    transport: 'http', url: 'https://api.githubcopilot.com/mcp/', auth: 'token',
    note: 'VS Code supports GitHub sign-in. For a personal access token, limit access to the repositories and permissions you need.',
    docs: 'https://github.com/github/github-mcp-server#remote-github-mcp-server',
    source: 'https://github.com/github/github-mcp-server'
  },
  {
    id: 'notion', name: 'Notion', category: 'Productivity',
    description: 'Find notes and update pages in your workspace.',
    transport: 'http', url: 'https://mcp.notion.com/mcp', auth: 'oauth',
    note: 'Sign in and choose a workspace.',
    caution: 'Pick the Notion workspace carefully at sign-in. Your assistant can read and edit any page you can access there.',
    docs: 'https://developers.notion.com/guides/mcp/get-started-with-mcp'
  },
  {
    id: 'figma', name: 'Figma', category: 'Design',
    description: 'Bring design context from Figma files into your editor.',
    transport: 'http', url: 'https://mcp.figma.com/mcp', auth: 'oauth',
    note: 'Sign in to Figma through a supported client. Share a frame link with your assistant to select a design.',
    docs: 'https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/'
  },
  {
    id: 'context7', name: 'Context7', category: 'Documentation',
    description: 'Find library docs and examples by version.',
    transport: 'http', url: 'https://mcp.context7.com/mcp/oauth', auth: 'oauth',
    note: 'This address uses browser sign-in. Ask about a library by name and include the version you use.',
    docs: 'https://context7.com/docs/resources/all-clients',
    source: 'https://github.com/upstash/context7'
  },
  {
    id: 'cloudflare', name: 'Cloudflare Docs', category: 'Documentation',
    description: 'Find setup guides in Cloudflare’s docs.',
    transport: 'http', url: 'https://docs.mcp.cloudflare.com/mcp', auth: 'none',
    note: 'This server searches public documentation. It has no access to your Cloudflare account.',
    docs: 'https://developers.cloudflare.com/agents/model-context-protocol/mcp-servers-for-cloudflare/',
    source: 'https://github.com/cloudflare/mcp-server-cloudflare'
  },
  {
    id: 'linear', name: 'Linear', category: 'Productivity',
    description: 'Search project updates and read team issues.',
    transport: 'http', url: 'https://mcp.linear.app/mcp/readonly', auth: 'oauth',
    note: 'This address exposes only read tools. Approve access to your workspace when you sign in.',
    docs: 'https://linear.app/docs/mcp'
  },
  {
    id: 'deepwiki', name: 'DeepWiki', category: 'Development',
    description: 'Ask how public GitHub projects work.',
    transport: 'http', url: 'https://mcp.deepwiki.com/mcp', auth: 'none',
    note: 'Use public repositories only. Give your assistant the owner and repository name, such as modelcontextprotocol/servers.',
    docs: 'https://docs.devin.ai/work-with-devin/deepwiki-mcp'
  },
  {
    id: 'stripe', name: 'Stripe', category: 'Business',
    description: 'Find Stripe guidance and work with payment records.',
    transport: 'http', url: 'https://mcp.stripe.com', auth: 'oauth',
    note: 'Some tools can change account data. In live mode, that data is real.',
    caution: 'Some tools can change account data, and in live mode that data is real. Start in a sandbox. Check that the permissions match your task before allowing access to live data.',
    docs: 'https://docs.stripe.com/mcp'
  },
  {
    id: 'sentry', name: 'Sentry', category: 'Development',
    description: 'Track application errors and slowdowns.',
    transport: 'http', url: 'https://mcp.sentry.dev/mcp', auth: 'oauth',
    note: 'Sign in with a hosted Sentry account.',
    caution: 'Use a hosted Sentry account. Check which Sentry projects you allow. Error reports can contain private customer data.',
    docs: 'https://mcp.sentry.dev/'
  },
  {
    id: 'filesystem', name: 'Filesystem', category: 'Utilities',
    description: 'Read and search files in one local folder.',
    transport: 'stdio', command: 'npx', auth: 'none',
    args: ['-y', '@modelcontextprotocol/server-filesystem@2.4.3', '--read-only', '--confine-roots', '{{folder}}'],
    note: 'Requires Node.js 24 or later with npx available to your client. This read-only setup downloads the reference server on first use. Choose a dedicated, empty test folder.',
    docs: 'https://github.com/modelcontextprotocol/servers/blob/main/src/filesystem/README.md',
    source: 'https://github.com/modelcontextprotocol/servers'
  },
  {
    id: 'time', name: 'Time', category: 'Utilities',
    description: 'Check local times and convert between time zones.',
    transport: 'stdio', command: 'uvx', auth: 'none',
    args: ['--from', 'mcp-server-time==2026.12.5', 'mcp-server-time'],
    note: 'Requires uv with uvx available to your client. It downloads the reference server on first use. Try converting New York time to London time.',
    docs: 'https://github.com/modelcontextprotocol/servers/blob/main/src/time/README.md',
    source: 'https://github.com/modelcontextprotocol/servers'
  }
]
