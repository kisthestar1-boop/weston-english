// 찰칵홈 · 웨스턴 어학원 홈페이지 '저장 창고' (원장님 관리자 모드용)
// 배포: 웹 앱 · 실행 사용자 = 나 · 액세스 = 모든 사용자
var PIN_HASH = '757ddf4cc47b2c98844098a734666055c75fc600045cf28495e877130cfccdfd'; // 'weston:' + 관리자 번호
var SITE = 'weston';
var NOTIFY = 'kisthestar1@gmail.com';

function folder_() {
  var p = PropertiesService.getScriptProperties();
  var id = p.getProperty('FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('찰칵홈_' + SITE + '_편집저장');
  p.setProperty('FOLDER', f.getId());
  return f;
}
function file_(name) {
  var it = folder_().getFilesByName(name);
  return it.hasNext() ? it.next() : null;
}
function readEdits_() {
  var f = file_('edits.json');
  if (!f) return { t: {}, tk: {}, i: {}, ik: {}, at: '' };
  try { return JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (e) { return { t: {}, tk: {}, i: {}, ik: {}, at: '' }; }
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function doGet(e) {
  return out_({ ok: 1, edits: readEdits_() });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var b = JSON.parse(e.postData.contents || '{}');
    if (hash_('weston:' + String(b.pin || '')) !== PIN_HASH) return out_({ ok: 0, err: 'pin' });
    if (b.op === 'check') return out_({ ok: 1 });
    var ed = b.edits || {};
    var fd = folder_();
    var imgs = ed.i || {};
    Object.keys(imgs).forEach(function (k) {
      var v = imgs[k];
      if (typeof v === 'string' && v.indexOf('data:image') === 0) {
        var m = v.match(/^data:(image\/[a-z]+);base64,(.*)$/);
        if (!m) { delete imgs[k]; return; }
        var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'img_' + Date.now() + '_' + k + '.jpg');
        var f = fd.createFile(blob);
        f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        imgs[k] = 'https://lh3.googleusercontent.com/d/' + f.getId();
      }
    });
    ed.i = imgs;
    ed.at = new Date().toISOString();
    var old = file_('edits.json');
    if (old) { old.setName('edits_' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd_HHmmss') + '.json'); }
    fd.createFile('edits.json', JSON.stringify(ed), 'application/json');
    try {
      MailApp.sendEmail(NOTIFY, '[찰칵홈] 웨스턴 원장님이 홈페이지를 수정했어요',
        '시간: ' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') +
        '\n글 수정: ' + Object.keys(ed.t || {}).length + '곳 · 사진 수정: ' + Object.keys(imgs).length + '곳' +
        '\n확인: https://westonenglish.co.kr/');
    } catch (x) {}
    return out_({ ok: 1, at: ed.at, edits: ed });
  } catch (err) {
    return out_({ ok: 0, err: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// 처음 한 번 실행해서 권한 허용 (편집기에서 ▶ 실행)
function setup() { folder_(); MailApp.getRemainingDailyQuota(); }
