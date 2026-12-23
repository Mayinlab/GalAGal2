import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { pathToFileURL } from 'url';
import { UserDataService } from '../user-data/user-data.service';

type EngineResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; details?: unknown } };

type EngineApiModule = {
  call: (method: string, input: Record<string, unknown>) => Promise<EngineResult>;
  createProject: (input: Record<string, unknown>) => Promise<EngineResult>;
  openProject: (input: Record<string, unknown>) => Promise<EngineResult>;
  listProjects: (input: Record<string, unknown>) => Promise<EngineResult>;
  listScenes: (input: Record<string, unknown>) => Promise<EngineResult>;
  readScene: (input: Record<string, unknown>) => Promise<EngineResult>;
  writeScene: (input: Record<string, unknown>) => Promise<EngineResult>;
  registerBackground: (input: Record<string, unknown>) => Promise<EngineResult>;
  registerPortrait: (input: Record<string, unknown>) => Promise<EngineResult>;
  registerVoice: (input: Record<string, unknown>) => Promise<EngineResult>;
  registerBgm: (input: Record<string, unknown>) => Promise<EngineResult>;
  listAssets: (input: Record<string, unknown>) => Promise<EngineResult>;
  startPreview: (input: Record<string, unknown>) => Promise<EngineResult>;
  stopPreview: (input: Record<string, unknown>) => Promise<EngineResult>;
  exportGame: (input: Record<string, unknown>) => Promise<EngineResult>;
};

const ASSET_FOLDER_TO_METHOD: Record<
  string,
  keyof Pick<
    EngineApiModule,
    'registerBackground' | 'registerPortrait' | 'registerVoice' | 'registerBgm'
  >
> = {
  background: 'registerBackground',
  figure: 'registerPortrait',
  vocal: 'registerVoice',
  bgm: 'registerBgm',
};

@Injectable()
export class EngineApiBridge {
  private engineApi: EngineApiModule | null = null;
  private readonly previewByProject = new Map<
    string,
    { previewId: string; url: string; port: number }
  >();

  workspaceRoot(): string {
    if (process.env.GALAGAL_WORKSPACE) {
      return path.resolve(process.env.GALAGAL_WORKSPACE);
    }
    try {
      return UserDataService.getGameRoot();
    } catch {
      return path.resolve(process.cwd(), 'public', 'games');
    }
  }

  async createProject(input: {
    projectId: string;
    name?: string;
    templateGamePath?: string;
  }) {
    return this.unwrap(
      await (
        await this.load()
      ).createProject({
        workspaceRoot: this.workspaceRoot(),
        ...input,
      }),
    );
  }

  async openProject(projectId: string) {
    return this.unwrap(
      await (
        await this.load()
      ).openProject({
        workspaceRoot: this.workspaceRoot(),
        projectId,
      }),
    );
  }

  async listProjects() {
    return this.unwrap(
      await (
        await this.load()
      ).listProjects({
        workspaceRoot: this.workspaceRoot(),
      }),
    ) as { workspaceRoot: string; projects: Array<{ projectId: string; name: string }> };
  }

  async writeScene(projectId: string, sceneName: string, text: string) {
    return this.unwrap(
      await (
        await this.load()
      ).writeScene({
        workspaceRoot: this.workspaceRoot(),
        projectId,
        sceneName,
        text,
      }),
    );
  }

  async readScene(projectId: string, sceneName = 'start.txt') {
    return this.unwrap(
      await (
        await this.load()
      ).readScene({
        workspaceRoot: this.workspaceRoot(),
        projectId,
        sceneName,
      }),
    );
  }

  async registerUploadedAsset(
    projectId: string,
    folder: string,
    fileName: string,
    buffer: Buffer,
  ) {
    const method = ASSET_FOLDER_TO_METHOD[folder];
    if (!method) {
      return null;
    }
    const tempDir = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), 'galagal-asset-'),
    );
    const sourcePath = path.join(tempDir, fileName);
    try {
      await fs.promises.writeFile(sourcePath, buffer);
      return this.unwrap(
        await (await this.load())[method]({
          workspaceRoot: this.workspaceRoot(),
          projectId,
          sourcePath,
          fileName,
        }),
      );
    } finally {
      await fs.promises.rm(tempDir, { recursive: true, force: true });
    }
  }

  async startPreview(projectId: string) {
    const existing = this.previewByProject.get(projectId);
    if (existing) {
      return existing;
    }
    const started = this.unwrap(
      await (
        await this.load()
      ).startPreview({
        workspaceRoot: this.workspaceRoot(),
        projectId,
      }),
    ) as { previewId: string; url: string; port: number };
    this.previewByProject.set(projectId, started);
    return started;
  }

  async exportGame(projectId: string, outputDir: string) {
    return this.unwrap(
      await (
        await this.load()
      ).exportGame({
        workspaceRoot: this.workspaceRoot(),
        projectId,
        outputDir,
      }),
    );
  }

  async call(method: string, input: Record<string, unknown> = {}) {
    return this.unwrap(
      await (
        await this.load()
      ).call(method, {
        workspaceRoot: this.workspaceRoot(),
        ...input,
      }),
    );
  }

  parseGameProjectPath(
    rawPath: string,
  ): { projectId: string; relativePath: string } | null {
    const decoded = decodeURI(rawPath ?? '').replace(/\\/g, '/');
    const workspaceRoot = this.workspaceRoot().replace(/\\/g, '/');
    let normalized = decoded.replace(/^\/+/, '');
    if (decoded.startsWith(workspaceRoot + '/') || decoded === workspaceRoot) {
      normalized = decoded.slice(workspaceRoot.length).replace(/^\/+/, '');
      const [projectId, ...rest] = normalized.split('/');
      if (!projectId || rest.length === 0) {
        return null;
      }
      return { projectId, relativePath: rest.join('/') };
    }
    normalized = normalized.replace(/^public\//, '');
    const match = normalized.match(/^games\/([^/]+)\/(.+)$/);
    if (!match) {
      return null;
    }
    return { projectId: match[1], relativePath: match[2] };
  }

  async writeGameText(rawPath: string, text: string) {
    const parsed = this.parseGameProjectPath(rawPath);
    if (!parsed) {
      return null;
    }
    const scene = this.parseGameScenePath(rawPath);
    if (scene) {
      return this.writeScene(scene.projectId, scene.sceneName, text);
    }
    return this.call('writeProjectFile', {
      projectId: parsed.projectId,
      relativePath: parsed.relativePath,
      text,
    });
  }

  async writeGameBinary(rawDirectory: string, fileName: string, buffer: Buffer) {
    const parsed = this.parseGameProjectPath(
      `${rawDirectory.replace(/\/+$/, '')}/${fileName}`,
    );
    if (!parsed) {
      return null;
    }
    const assetTarget = this.parseGameAssetUpload(rawDirectory);
    if (assetTarget) {
      return this.registerUploadedAsset(
        assetTarget.projectId,
        assetTarget.folder,
        fileName,
        buffer,
      );
    }
    const tempDir = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), 'galagal-file-'),
    );
    const sourcePath = path.join(tempDir, fileName);
    try {
      await fs.promises.writeFile(sourcePath, buffer);
      return this.call('writeProjectBinary', {
        projectId: parsed.projectId,
        relativePath: parsed.relativePath,
        sourcePath,
      });
    } finally {
      await fs.promises.rm(tempDir, { recursive: true, force: true });
    }
  }

  async copyGameFileWithIncrement(projectId: string, relativePath: string) {
    const sourcePath = path.join(this.workspaceRoot(), projectId, relativePath);
    const dir = path.posix.dirname(relativePath);
    const ext = path.extname(relativePath);
    const base = path.basename(relativePath, ext);
    let nextRelative = `${dir}/${base}_001${ext}`.replace(/^\.\//, '');
    for (let index = 1; index < 1000; index += 1) {
      nextRelative = `${dir}/${base}_${index.toString().padStart(3, '0')}${ext}`.replace(
        /^\.\//,
        '',
      );
      try {
        await this.call('readProjectFile', {
          projectId,
          relativePath: nextRelative,
        });
      } catch (error) {
        if ((error as { code?: string }).code === 'FILE_NOT_FOUND') {
          break;
        }
        throw error;
      }
    }
    const written = (await this.call('copyIntoProject', {
      projectId,
      sourcePath,
      relativePath: nextRelative,
    })) as { path: string };
    return written.path;
  }

  parseGameScenePath(rawPath: string): { projectId: string; sceneName: string } | null {
    const normalized = decodeURI(rawPath).replace(/\\/g, '/').replace(/^\/+/, '');
    const match = normalized.match(
      /^(?:public\/)?games\/([^/]+)\/game\/scene\/(.+\.txt)$/i,
    );
    if (!match) {
      return null;
    }
    return { projectId: match[1], sceneName: match[2] };
  }

  parseGameAssetUpload(
    rawDirectory: string,
  ): { projectId: string; folder: string } | null {
    const normalized = decodeURI(rawDirectory)
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .replace(/\/+$/, '');
    const match = normalized.match(
      /^(?:public\/)?games\/([^/]+)\/game\/(background|figure|vocal|bgm)$/i,
    );
    if (!match) {
      return null;
    }
    return { projectId: match[1], folder: match[2].toLowerCase() };
  }

  private unwrap(result: EngineResult) {
    if (result.ok === false) {
      const error = new Error(result.error.message) as Error & {
        code?: string;
        details?: unknown;
      };
      error.code = result.error.code;
      error.details = result.error.details;
      throw error;
    }
    return result.data;
  }

  private async load(): Promise<EngineApiModule> {
    if (this.engineApi) {
      return this.engineApi;
    }
    const indexPath = this.findEngineApiIndex();
    const importEsm = new Function(
      'specifier',
      'return import(specifier)',
    ) as (specifier: string) => Promise<EngineApiModule>;
    this.engineApi = await importEsm(pathToFileURL(indexPath).href);
    return this.engineApi;
  }

  private findEngineApiIndex(): string {
    const candidates = [
      path.resolve(
        process.cwd(),
        '..',
        '..',
        'webgal',
        'packages',
        'engine-api',
        'src',
        'index.js',
      ),
      path.resolve(
        process.cwd(),
        'vendor',
        'webgal',
        'packages',
        'engine-api',
        'src',
        'index.js',
      ),
    ];
    let dir = process.cwd();
    for (let i = 0; i < 8; i += 1) {
      candidates.push(
        path.join(
          dir,
          'vendor',
          'webgal',
          'packages',
          'engine-api',
          'src',
          'index.js',
        ),
      );
      dir = path.dirname(dir);
    }
    const found = candidates.find((candidate) => fs.existsSync(candidate));
    if (!found) {
      throw new Error('WebGAL engine API was not found.');
    }
    return found;
  }
}
