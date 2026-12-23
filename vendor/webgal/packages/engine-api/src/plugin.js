import { call, ENGINE_API_VERSION, listMethods } from './engine.js';

const TOOL_SCHEMAS = {
  createProject: {
    description: 'Create a local WebGAL game project.',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        name: { type: 'string' },
      },
    },
  },
  openProject: {
    description: 'Open an existing local game project.',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
      },
    },
  },
  listProjects: {
    description: 'List local game projects in the workspace.',
    inputSchema: {
      type: 'object',
      properties: {
        workspaceRoot: { type: 'string' },
      },
    },
  },
  listScenes: {
    description: 'List scene files in a project.',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
      },
    },
  },
  readScene: {
    description: 'Read a scene as raw text and parsed commands.',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        sceneName: { type: 'string' },
      },
    },
  },
  writeScene: {
    description: 'Write a scene from raw text or a commands array.',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        sceneName: { type: 'string' },
        text: { type: 'string' },
        commands: { type: 'array' },
      },
    },
  },
  readCommands: {
    description: 'Read parsed commands from a scene.',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        sceneName: { type: 'string' },
      },
    },
  },
  writeCommands: {
    description: 'Replace a scene with a commands array.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'commands'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        sceneName: { type: 'string' },
        commands: { type: 'array' },
      },
    },
  },
  registerBackground: {
    description: 'Copy a background image into the project.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'sourcePath'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        sourcePath: { type: 'string' },
        fileName: { type: 'string' },
      },
    },
  },
  registerPortrait: {
    description: 'Copy a portrait image into the project.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'sourcePath'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        sourcePath: { type: 'string' },
        fileName: { type: 'string' },
      },
    },
  },
  registerVoice: {
    description: 'Copy a voice clip into the project.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'sourcePath'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        sourcePath: { type: 'string' },
        fileName: { type: 'string' },
      },
    },
  },
  registerBgm: {
    description: 'Copy a BGM track into the project.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'sourcePath'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        sourcePath: { type: 'string' },
        fileName: { type: 'string' },
      },
    },
  },
  listAssets: {
    description: 'List registered backgrounds, portraits, voices, and BGM.',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
      },
    },
  },
  startPreview: {
    description: 'Start a local preview server for a project.',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        host: { type: 'string' },
        port: { type: 'integer' },
      },
    },
  },
  stopPreview: {
    description: 'Stop a preview server started by startPreview.',
    inputSchema: {
      type: 'object',
      required: ['previewId'],
      properties: {
        previewId: { type: 'string' },
      },
    },
  },
  exportGame: {
    description: 'Export a playable game directory.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'outputDir'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        outputDir: { type: 'string' },
      },
    },
  },
  readConfig: {
    description: 'Read a project config.txt file.',
    inputSchema: {
      type: 'object',
      required: ['projectId'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
      },
    },
  },
  writeConfig: {
    description: 'Write a project config.txt file.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'text'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        text: { type: 'string' },
      },
    },
  },
  readProjectFile: {
    description: 'Read a text file inside a project.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'relativePath'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        relativePath: { type: 'string' },
      },
    },
  },
  writeProjectFile: {
    description: 'Write a text file inside a project.',
    inputSchema: {
      type: 'object',
      required: ['projectId', 'relativePath', 'text'],
      properties: {
        workspaceRoot: { type: 'string' },
        projectId: { type: 'string' },
        relativePath: { type: 'string' },
        text: { type: 'string' },
      },
    },
  },
};

export function createEnginePlugin() {
  const tools = listMethods().map((name) => ({
    name,
    description: TOOL_SCHEMAS[name]?.description ?? name,
    inputSchema: TOOL_SCHEMAS[name]?.inputSchema ?? { type: 'object' },
  }));

  return {
    name: 'galagal-webgal-engine',
    version: ENGINE_API_VERSION,
    tools,
    async call(name, input = {}) {
      return call(name, input);
    },
  };
}
