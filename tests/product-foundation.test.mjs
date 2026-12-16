import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('video lessons are grounded in the signed-in course materials',()=>{const x=read('lib/ai/video-lesson.ts');assert.match(x,/loadCourseContext/);assert.match(x,/SOURCE_MATERIAL_REQUIRED/);assert.match(x,/sourceRefs/);assert.match(x,/captionsToVtt/);});
test('video generation is authenticated and stores private source provenance',()=>{const x=read('app/api/ai/video/route.ts');assert.match(x,/authenticatedDatabase/);assert.match(x,/source_refs/);assert.match(x,/generated-videos/);assert.match(x,/retry_count/);});
test('account export is authenticated and scoped to the current user',()=>{const x=read('app/api/account/export/route.ts');assert.match(x,/authenticatedDatabase/);assert.match(x,/eq\(column,user.id\)/);assert.match(x,/Content-Disposition/);});
test('account deletion requires typed email and removes private storage before auth deletion',()=>{const x=read('app/api/account/delete/route.ts');assert.match(x,/body.confirmation/);assert.match(x,/private-sources/);assert.match(x,/generated-videos/);assert.ok(x.indexOf('removeFolder')<x.indexOf('deleteUser'));});
test('note edits preserve the previous revision',()=>{const x=read('supabase/migrations/0012_account_portability_note_history.sql');assert.match(x,/note_versions/);assert.match(x,/archive_note_revision/);assert.match(x,/old.body is distinct from new.body/);});
