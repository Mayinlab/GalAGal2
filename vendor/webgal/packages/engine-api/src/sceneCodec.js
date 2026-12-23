const COMMANDS = new Set([
  'say',
  'changeBg',
  'changeFigure',
  'changeFigureDiff',
  'character',
  'bgm',
  'playVideo',
  'pixiPerform',
  'pixiInit',
  'intro',
  'miniAvatar',
  'changeScene',
  'choose',
  'end',
  'setComplexAnimation',
  'setFilter',
  'label',
  'jumpLabel',
  'chooseLabel',
  'setVar',
  'if',
  'callScene',
  'showVars',
  'unlockCg',
  'unlockBgm',
  'filmMode',
  'setTextbox',
  'setAnimation',
  'playEffect',
  'setTempAnimation',
  'setTransform',
  'setTransition',
  'getUserInput',
  'applyStyle',
  'wait',
  'callSteam',
  'return',
]);

const AUDIO_EXT = /\.(ogg|mp3|wav|opus|m4a)$/i;

function splitArgs(raw) {
  if (!raw) {
    return { content: '', args: [] };
  }
  const parts = raw.split(' -');
  const content = parts[0] ?? '';
  const args = [];
  for (const part of parts.slice(1)) {
    const token = part.trim();
    if (!token) {
      continue;
    }
    const eq = token.indexOf('=');
    if (eq < 0) {
      if (AUDIO_EXT.test(token)) {
        args.push({ key: 'vocal', value: token });
      } else {
        args.push({ key: token, value: true });
      }
      continue;
    }
    const key = token.slice(0, eq).trim();
    const value = token.slice(eq + 1).trim();
    if (value === 'true' || value === 'false') {
      args.push({ key, value: value === 'true' });
    } else if (value !== '' && !Number.isNaN(Number(value))) {
      args.push({ key, value: Number(value) });
    } else {
      args.push({ key, value });
    }
  }
  return { content, args };
}

function serializeArgs(args = []) {
  return args
    .map((arg) => {
      if (!arg || typeof arg.key !== 'string' || arg.key === '') {
        return '';
      }
      if (arg.key === 'vocal' && typeof arg.value === 'string' && AUDIO_EXT.test(arg.value) && !arg.value.includes('=')) {
        return ` -${arg.value}`;
      }
      if (arg.value === true) {
        return ` -${arg.key}`;
      }
      if (arg.value === false) {
        return ` -${arg.key}=false`;
      }
      return ` -${arg.key}=${arg.value}`;
    })
    .join('');
}

export function parseSceneText(text, sceneName = 'scene.txt') {
  const source = typeof text === 'string' ? text.replace(/\r\n/g, '\n') : '';
  const lines = source.split('\n');
  const commands = [];

  lines.forEach((line, index) => {
    const raw = line;
    const trimmed = line.trim();
    if (trimmed === '') {
      commands.push({
        index,
        command: 'blank',
        content: '',
        args: [],
        raw,
      });
      return;
    }

    const commentSplit = line.split(/(?<!\\);/);
    const statement = (commentSplit[0] ?? '').replaceAll('\\;', ';');
    const inlineComment = commentSplit.slice(1).join(';').trim();

    if (statement.trim() === '') {
      commands.push({
        index,
        command: 'comment',
        content: inlineComment,
        args: [],
        raw,
      });
      return;
    }

    const colon = statement.indexOf(':');
    let command;
    let rest;
    let speaker;

    if (colon < 0) {
      command = 'say';
      rest = statement;
      speaker = '';
    } else {
      const head = statement.slice(0, colon);
      rest = statement.slice(colon + 1);
      if (COMMANDS.has(head)) {
        command = head;
      } else {
        command = 'say';
        speaker = head;
      }
    }

    const parsed = splitArgs(rest);
    const item = {
      index,
      command,
      content: parsed.content,
      args: parsed.args,
      raw,
    };
    if (command === 'say') {
      item.speaker = speaker ?? '';
    }
    if (inlineComment) {
      item.comment = inlineComment;
    }
    commands.push(item);
  });

  return {
    sceneName,
    text: source,
    commands,
  };
}

export function serializeCommands(commands) {
  if (!Array.isArray(commands)) {
    throw new Error('commands must be an array.');
  }
  return commands
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return '';
      }
      if (typeof item.raw === 'string' && item.keepRaw) {
        return item.raw;
      }
      if (item.command === 'blank') {
        return '';
      }
      if (item.command === 'comment') {
        return `;${item.content ?? ''}`;
      }
      const args = serializeArgs(item.args);
      const comment = item.comment ? ` ;${item.comment}` : '';
      if (item.command === 'say' || !item.command) {
        const speaker = item.speaker ?? '';
        return `${speaker}:${item.content ?? ''}${args};${comment}`;
      }
      return `${item.command}:${item.content ?? ''}${args};${comment}`;
    })
    .join('\n')
    .replace(/\n*$/, '\n');
}

export function listCommandCatalog() {
  return [...COMMANDS];
}
