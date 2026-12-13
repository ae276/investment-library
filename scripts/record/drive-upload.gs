/**
 * Google Apps Script web app that saves a final recording into the Drive folder
 * "ספריית ההשקעות - גיבוי הקלטות". The recording workflow POSTs each published MP3 here.
 *
 * Setup (once): script.google.com > New project > paste this file > set TOKEN below to a long
 * random string > Deploy > New deployment > type Web app > Execute as: Me, Who has access: Anyone
 * > Deploy > authorise > copy the Web app URL. Then add two repository secrets on GitHub:
 *   DRIVE_UPLOAD_URL   = the Web app URL
 *   DRIVE_UPLOAD_TOKEN = the same random string as TOKEN
 * Only a request with the right token can write, and only into this one folder.
 */
const FOLDER_ID = '1qNOYTMd3HEcFDDHfjxiRnENz4s1GfoD-';
const TOKEN = 'PUT-A-LONG-RANDOM-STRING-HERE';

function doPost(e) {
  if (!e || !e.parameter || e.parameter.token !== TOKEN || TOKEN.indexOf('PUT-') === 0) {
    return json({ ok: false, error: 'forbidden' });
  }
  const name = String(e.parameter.name || '').replace(/[^A-Za-z0-9._-]/g, '');
  if (!/\.mp3$/.test(name)) return json({ ok: false, error: 'bad name' });
  const bytes = Utilities.base64Decode(e.postData.contents);
  const folder = DriveApp.getFolderById(FOLDER_ID);
  // One final version per book: an earlier upload with the same name goes to the trash.
  const old = folder.getFilesByName(name);
  while (old.hasNext()) old.next().setTrashed(true);
  const file = folder.createFile(Utilities.newBlob(bytes, 'audio/mpeg', name));
  return json({ ok: true, id: file.getId(), name: name, size: file.getSize() });
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
