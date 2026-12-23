import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import {
  IUploadFileInfo,
  WebgalFsService,
} from '../webgal-fs/webgal-fs.service';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AssetsService } from './assets.service';
import {
  CreateNewFileDto,
  DeleteFileOrDirDto,
  CreateNewFolderDto,
  RenameFileDto,
  UploadFilesDto,
  EditTextFileDto,
  ImageDimensionsResponseDto,
  CopyFileWithIncrementDto,
  TrashFileOrDirDto,
} from './assets.dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import { _open } from '../../util/open';
import { EngineApiBridge } from '../engine-api/engine-api.bridge';

@Controller('api/assets')
@ApiTags('Assets')
export class AssetsController {
  constructor(
    private readonly webgalFs: WebgalFsService,
    private readonly assets: AssetsService,
    private readonly engineApi: EngineApiBridge,
  ) {}

  @Get('readAssets/:readDirPath(*)')
  @ApiOperation({ summary: 'Read Assets' })
  @ApiResponse({
    status: 200,
    description: 'Retrieve the assets of the directory.',
  })
  @ApiParam({
    name: 'readDirPath',
    type: String,
    description:
      'Path of the directory to read assets from, including subdirectories.',
  })
  async readAssets(@Param('readDirPath') readDirPath: string) {
    readDirPath = decodeURI(`public/${readDirPath}`);
    const dirPath = this.webgalFs.getPathFromRoot(`${readDirPath}`);
    const dirInfo = await this.webgalFs.getDirInfo(dirPath);
    return { readDirPath, dirPath, dirInfo };
  }

  @Post('openDict/:dirPath(*)')
  @ApiOperation({ summary: 'Open Assets Dictionary' })
  @ApiResponse({
    status: 200,
    description: 'Opens the assets dictionary for a specified game.',
  })
  @ApiParam({
    name: 'dirPath',
    type: String,
    description: 'Directory path to open.',
  })
  async openDict(@Param('dirPath') dirPath: string) {
    dirPath = decodeURI(`public/${dirPath}`); // Optionally decode the URI if necessary
    const path = this.webgalFs.getPathFromRoot(dirPath);
    await _open(path);
  }

  @Post('createNewFile')
  @ApiOperation({ summary: 'Create a New FIle' })
  @ApiResponse({ status: 200, description: 'Successfully created the File.' })
  @ApiResponse({
    status: 400,
    description: 'Failed to create the File or file already exists.',
  })
  async createNewFile(
    @Body() createNewFileData: CreateNewFileDto,
  ): Promise<string | void> {
    const logicalPath = `${createNewFileData.source}/${createNewFileData.name}`;
    const gamePath = this.engineApi.parseGameProjectPath(logicalPath);
    if (gamePath) {
      try {
        await this.engineApi.call('readProjectFile', {
          projectId: gamePath.projectId,
          relativePath: gamePath.relativePath,
        });
        throw new BadRequestException('Scene already exists');
      } catch (error) {
        if (error instanceof BadRequestException) {
          throw error;
        }
        if ((error as { code?: string }).code !== 'FILE_NOT_FOUND') {
          throw error;
        }
      }
      await this.engineApi.call('writeProjectFile', {
        projectId: gamePath.projectId,
        relativePath: gamePath.relativePath,
        text: '',
      });
      return 'created';
    }
    const path = this.webgalFs.getPathFromRoot(`public/${logicalPath}`);

    if (await this.webgalFs.exists(path)) {
      throw new BadRequestException('Scene already exists');
    }

    return this.webgalFs.createEmptyFile(path);
  }

  @Post('createNewFolder')
  @ApiOperation({ summary: 'Create Folder' })
  @ApiResponse({ status: 200, description: 'Folder created successfully.' })
  @ApiResponse({ status: 400, description: 'Failed to create Folder.' })
  async createNewFolder(@Body() createNewFolderData: CreateNewFolderDto) {
    const logicalPath = `${createNewFolderData.source}/${createNewFolderData.name}`;
    const gamePath = this.engineApi.parseGameProjectPath(logicalPath);
    if (gamePath) {
      await this.engineApi.call('createProjectFolder', {
        projectId: gamePath.projectId,
        relativePath: gamePath.relativePath,
      });
      return true;
    }
    await this.webgalFs.mkdir(
      this.webgalFs.getPathFromRoot(`public/${createNewFolderData.source}`),
      createNewFolderData.name,
    );
    return true;
  }

  @Post('upload')
  @UseInterceptors(FilesInterceptor('files'))
  @ApiOperation({ summary: 'Upload Files' })
  @ApiResponse({ status: 200, description: 'Files uploaded successfully.' })
  @ApiResponse({ status: 400, description: 'Failed to upload files.' })
  async upload(@UploadedFiles() files, @Body() uploadFilesDto: UploadFilesDto) {
    if (this.engineApi.parseGameProjectPath(uploadFilesDto.targetDirectory)) {
      for (const file of files) {
        await this.engineApi.writeGameBinary(
          uploadFilesDto.targetDirectory,
          file.originalname,
          file.buffer,
        );
      }
      return true;
    }
    const fileInfos: IUploadFileInfo[] = files.map((file) => {
      return { fileName: file.originalname, file: file.buffer };
    });
    return this.webgalFs.writeFiles(
      `public/${uploadFilesDto.targetDirectory}`,
      fileInfos,
    );
  }

  @Post('delete')
  @ApiOperation({ summary: 'Delete File or Directory' })
  @ApiResponse({
    status: 200,
    description: 'Successfully deleted the file or directory.',
  })
  @ApiResponse({
    status: 400,
    description: 'Failed to delete the file or directory.',
  })
  async deleteFileOrDir(@Body() fileOperationDto: DeleteFileOrDirDto) {
    const gamePath = this.engineApi.parseGameProjectPath(fileOperationDto.source);
    if (gamePath) {
      await this.engineApi.call('deleteProjectPath', {
        projectId: gamePath.projectId,
        relativePath: gamePath.relativePath,
      });
      return true;
    }
    return this.webgalFs.deleteFileOrDirectory(
      this.webgalFs.getPathFromRoot(`public/${fileOperationDto.source}`),
    );
  }

  @Post('rename')
  @ApiOperation({ summary: 'Rename File or Directory' })
  @ApiResponse({
    status: 200,
    description: 'Successfully renamed the file or directory.',
  })
  @ApiResponse({
    status: 400,
    description: 'Failed to rename the file or directory.',
  })
  async rename(@Body() fileOperationDto: RenameFileDto) {
    const gamePath = this.engineApi.parseGameProjectPath(fileOperationDto.source);
    if (gamePath) {
      await this.engineApi.call('renameProjectPath', {
        projectId: gamePath.projectId,
        relativePath: gamePath.relativePath,
        newName: fileOperationDto.newName,
      });
      return 'File renamed!';
    }
    return this.webgalFs.renameFile(
      this.webgalFs.getPathFromRoot(`public/${fileOperationDto.source}`),
      fileOperationDto.newName,
    );
  }

  @Post('trash')
  @ApiOperation({ summary: 'trash File or Directory' })
  @ApiResponse({
    status: 200,
    description: 'Successfully trash the file or directory.',
  })
  @ApiResponse({
    status: 400,
    description: 'Failed to trash the file or directory.',
  })
  async trashFileOrDir(@Body() fileOperationDto: TrashFileOrDirDto) {
    const gamePath = this.engineApi.parseGameProjectPath(fileOperationDto.source);
    if (gamePath) {
      await this.engineApi.call('deleteProjectPath', {
        projectId: gamePath.projectId,
        relativePath: gamePath.relativePath,
      });
      return true;
    }
    const result = await this.webgalFs.trashFileOrDirectory(
      this.webgalFs.getPathFromRoot(`public/${fileOperationDto.source}`),
    );
    if (!result) {
      throw new BadRequestException('Failed to trash the file or directory.');
    }
    return result;
  }

  @Post('editTextFile')
  @ApiOperation({ summary: 'Edit Text File' })
  @ApiResponse({ status: 200, description: 'File edited successfully.' })
  @ApiResponse({ status: 400, description: 'Failed to edit the text.' })
  async editTextFile(@Body() editTextFileData: EditTextFileDto) {
    const written = await this.engineApi.writeGameText(
      editTextFileData.path,
      editTextFileData.textFile,
    );
    if (written) {
      return 'Updated.';
    }
    const filePath = await this.assets.ensureTextFileParentDir(
      editTextFileData.path,
    );
    return this.webgalFs.updateTextFile(filePath, editTextFileData.textFile);
  }

  @Get('getImageDimensions/:imagePath(*)')
  @ApiOperation({ summary: 'Get Image Dimensions' })
  @ApiResponse({
    status: 200,
    description: 'Returns the width, height, and type of the image.',
    type: ImageDimensionsResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Failed to get image dimensions.',
  })
  @ApiParam({
    name: 'imagePath',
    type: String,
    description: 'Path to the image file relative to public/',
  })
  async getImageDimensions(@Param('imagePath') imagePath: string) {
    return this.assets.getImageDimensions(imagePath);
  }

  @Post('copyFileWithIncrement')
  @ApiOperation({ summary: 'Copy File With Increment' })
  @ApiResponse({ status: 200, description: 'File copied successfully.' })
  @ApiResponse({ status: 400, description: 'Failed to copy the file.' })
  async copyFileWithIncrement(@Body() copyFileDto: CopyFileWithIncrementDto) {
    const { source } = copyFileDto;
    const gamePath = this.engineApi.parseGameProjectPath(source);
    if (gamePath) {
      return this.engineApi.copyGameFileWithIncrement(
        gamePath.projectId,
        gamePath.relativePath,
      );
    }
    const sourcePath = this.webgalFs.getPathFromRoot(`public/${source}`);
    return this.webgalFs.copyFileWithIncrement(sourcePath);
  }
}
