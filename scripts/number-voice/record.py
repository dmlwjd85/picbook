"""비춤 수학의 문장을 녹음한다. 이미 녹음한 문장은 건너뛴다.

  pip install supertonic faster-whisper soundfile numpy   (ffmpeg도 필요하다)
  python3 scripts/number-voice/record.py            새 문장만 녹음하고 목록(clips.js)을 고친다
  python3 scripts/number-voice/record.py --prune    화면에서 사라진 문장의 녹음을 함께 지운다

목소리는 Supertonic 3의 F2이다. 상업적으로 쓸 수 있고(OpenRAIL-M), AI 음성임을 화면에서 알린다.
녹음마다 받아쓰기로 확인하고, 다르게 들리면 씨앗을 바꾸어 다시 녹음한다.
"""
import hashlib, json, re, subprocess, sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'hosting/number/voice'
LIST = OUT / 'clips.js'
VOICE, SPEED, STEPS, RATE = 'F2', 0.76, 10, 24000
CHECKER = 'mobiuslabsgmbh/faster-whisper-large-v3-turbo'


def node(*args):
    done = subprocess.run(['node', str(Path(__file__).with_name('lines.mjs')), *args], capture_output=True, text=True, check=True)
    return json.loads(done.stdout)


def recorded():
    if not LIST.exists():
        return {}
    text = LIST.read_text(encoding='utf-8')
    return json.loads(text[text.index('{') : text.rindex('}') + 1].replace(',\n}', '\n}'))


def save(clips, order):
    rows = [(line, clips[line]) for line in order if line in clips] + [(k, v) for k, v in clips.items() if k not in set(order)]
    body = ',\n'.join(json.dumps(k, ensure_ascii=False) + ':' + json.dumps(v) for k, v in rows)
    LIST.write_text('// 녹음한 문장과 파일 이름. scripts/number-voice/record.py가 만든다.\nconst voiceClips = {\n' + body + '\n}\n', encoding='utf-8')


# ── 읽는 빠르기 ─────────────────────────────────────────
def breathe(line):
    """답을 말하기 전에 잠깐 쉰다. ‘하나에 하나가 더 오면, 둘이야.’"""
    line = re.sub(r'(오면|가면|모으면|꺼내면|주면|떨어지면|묶으면|이으면) ', r'\1, ', line)
    return re.sub(r'^(\S+(?: (?:더하기|빼기|나누기) \S+)*[은는]) (?=.*같아\.$)', r'\1, ', line)


# ── 다듬기 ─────────────────────────────────────────────
def polish(wave, rate):
    """앞뒤의 빈 소리를 자르고 크기를 고르게 맞춘다."""
    step = rate // 100
    level = np.sqrt(np.convolve(wave**2, np.ones(step) / step, 'same'))
    loud = np.flatnonzero(level > max(0.004, level.max() * 0.02))
    start, end = max(0, loud[0] - int(0.03 * rate)), min(len(wave), loud[-1] + int(0.06 * rate))
    wave = wave[start:end].copy()
    active = level[start:end]
    wave *= 0.1 / np.sqrt(np.mean(wave[active > level.max() * 0.1] ** 2))
    peak = np.abs(wave).max()
    if peak > 0.84:
        wave *= 0.84 / peak
    fade = int(0.012 * rate)
    wave[:fade] *= np.linspace(0, 1, fade)
    wave[-fade:] *= np.linspace(1, 0, fade)
    # 문장과 문장 사이의 쉼은 녹음 끝에 넣어 둔다.
    return np.concatenate([wave, np.zeros(int(0.2 * rate), wave.dtype)])


def encode(wave, rate):
    """mp3로 만들어 저장하고 파일 이름을 돌려준다. 이름은 소리로 정하므로 다시 녹음하면 이름도 바뀐다."""
    sound = subprocess.run(
        ['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-ar', str(RATE), '-b:a', '40k', '-map_metadata', '-1', '-write_xing', '0', '-f', 'mp3', '-'],
        input=wave.astype('<f4').tobytes(), capture_output=True, check=True).stdout
    name = hashlib.sha1(sound).hexdigest()[:10]
    (OUT / (name + '.mp3')).write_bytes(sound)
    return name


# ── 받아쓰기로 확인하기 ───────────────────────────────────
SINO = '영일이삼사오육칠팔구'


def number(text):
    n = int(text)
    if n >= 100:
        return ('' if n < 200 else SINO[n // 100]) + '백' + (number(str(n % 100)) if n % 100 else '')
    tens, ones = divmod(n, 10)
    return (('' if tens == 1 else SINO[tens]) + '십' if tens else '') + (SINO[ones] if ones or not tens else '')


WORDS = [(word, digit) for digit, words in {
    '0': '영', '1': '하나 한 일', '2': '둘 두 이', '3': '셋 세 삼', '4': '넷 네 사', '5': '다섯 오',
    '6': '여섯 육', '7': '일곱 칠', '8': '여덟 팔', '9': '아홉 구', '10': '열 십',
}.items() for word in words.split()]


def plain(text):
    """받아쓴 글에는 다섯이 5나 오로 적히기도 한다. 수를 모두 숫자로 바꾸어 견준다."""
    text = text.replace('+', '더하기').replace('-', '빼기').replace('=', '')
    text = re.sub(r'\d+', lambda m: number(m[0]), text)
    for word, digit in sorted(WORDS, key=lambda w: -len(w[0])):
        text = text.replace(word, digit)
    # 소리가 같은 글자는 같은 것으로 본다. 넷이[네시]는 4시로, 여덟에[여덜베]는 8배로 적힌다.
    text = re.sub(r'(?<=\d)시', '2', re.sub(r'(?<=\d)배', '에', text)).replace('잊', '잇')
    for a, b in [('의', '에'), ('빛', '빋'), ('돼', '되'), ('됐', '됬'), ('쏙', '속'), ('봐', '바'), ('에요', '예요'), ('넣', '너'), ('있', '이'), ('갔', '가')]:
        text = text.replace(a, b)
    return re.sub(r'[^가-힣0-9]', '', text)


def errors(expected, heard):
    """이어 붙인 문장들과 받아쓴 글을 맞추어 문장마다 틀린 글자 수를 센다."""
    a, b = ''.join(expected), heard
    cost = np.zeros((len(a) + 1, len(b) + 1), np.int32)
    cost[:, 0], cost[0] = np.arange(len(a) + 1), np.arange(len(b) + 1)
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            cost[i, j] = min(cost[i - 1, j] + 1, cost[i, j - 1] + 1, cost[i - 1, j - 1] + (a[i - 1] != b[j - 1]))
    owner = [k for k, text in enumerate(expected) for _ in text]
    wrong, i, j = [0] * len(expected), len(a), len(b)
    while i or j:
        here = owner[max(0, i - 1)]
        if i and j and cost[i, j] == cost[i - 1, j - 1] + (a[i - 1] != b[j - 1]):
            wrong[here] += a[i - 1] != b[j - 1]
            i, j = i - 1, j - 1
        elif i and cost[i, j] == cost[i - 1, j] + 1:
            wrong[here] += 1
            i -= 1
        else:
            wrong[here] += 1
            j -= 1
    return wrong


def listen(model, waves, rate):
    """여러 녹음을 28초 안쪽으로 이어 붙여 한 번에 받아쓴다. (번호 목록, 받아쓴 글)을 돌려준다."""
    from math import gcd
    from scipy.signal import resample_poly

    pack, size = [], 0
    def flush():
        joined = np.concatenate([part for k in pack for part in (waves[k], np.zeros(int(0.7 * rate), np.float32))])
        g = gcd(rate, 16000)
        audio = resample_poly(joined, 16000 // g, rate // g).astype(np.float32)
        found, _ = model.transcribe(audio, language='ko', beam_size=1, condition_on_previous_text=False, without_timestamps=True)
        return list(pack), plain(''.join(part.text for part in found))
    for k, wave in enumerate(waves):
        length = len(wave) / rate + 0.7
        if pack and size + length > 28:
            yield flush()
            pack, size = [], 0
        pack.append(k)
        size += length
    if pack:
        yield flush()


def main():
    from faster_whisper import WhisperModel
    from supertonic import TTS

    order = node()
    clips = recorded()
    if '--prune' in sys.argv:
        clips = {line: name for line, name in clips.items() if line in set(order)}
    todo = [line for line in order if line not in clips]
    print(len(order), '문장 가운데', len(todo), '문장을 녹음한다', flush=True)
    if todo:
        tts = TTS()
        style = tts.get_voice_style(voice_name=VOICE)
        rate = tts.sample_rate
        checker = next((str(p) for p in map(Path, sys.argv[1:]) if p.is_dir()), CHECKER)
        model = WhisperModel(checker, device='cpu', compute_type='int8')
        best = {}
        for take in range(4):
            for at in range(0, len(todo), 100):
                part = todo[at : at + 100]
                waves = []
                for line in part:
                    np.random.seed(int(hashlib.sha1((line + str(take)).encode()).hexdigest()[:8], 16))
                    wave, _ = tts.synthesize(breathe(line), voice_style=style, lang='ko', total_steps=STEPS, speed=SPEED)
                    waves.append(polish(np.asarray(wave).squeeze().astype(np.float32), rate))
                for pack, heard in listen(model, waves, rate):
                    for k, wrong in zip(pack, errors([plain(part[k]) for k in pack], heard)):
                        line = part[k]
                        if line in best and wrong >= best[line][0]:
                            continue
                        best[line] = (wrong, heard)
                        clips[line] = encode(waves[k], rate)
                save(clips, order)
                print('  ', take + 1, '번째', at + len(part), '/', len(todo), flush=True)
            # 받아쓴 글이 다른 문장만 씨앗을 바꾸어 다시 해 본다.
            todo = [line for line in todo if best[line][0]]
            print('다시 들을 문장', len(todo), flush=True)
            if not todo:
                break
        for line in todo:
            print('  확인이 필요해:', best[line][0], line)
    save(clips, order)
    used = set(clips.values())
    for path in OUT.glob('*.mp3'):
        if path.stem not in used:
            path.unlink()
    print('녹음', len(clips), '개', round(sum(p.stat().st_size for p in OUT.glob('*.mp3')) / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
