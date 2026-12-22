import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.invalid';
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
const cloud = await import('./app/cloud.ts');

test('private recording round trip, reuse and deletion', async t => {
  const objects = new Map();
  let saved;
  t.mock.method(globalThis,'fetch',async (url,options) => {
    const {pathname} = new URL(url);
    if (pathname === '/auth/v1/verify') return Response.json({access_token:'test',user:{id:'user'}});
    assert.equal(options.headers.Authorization,'Bearer test');
    if (pathname === '/rest/v1/chats') {
      saved = options.method === 'DELETE' ? null : JSON.parse(options.body);
    } else if (options.method === 'DELETE') {
      for (const name of JSON.parse(options.body).prefixes) objects.delete(name);
    } else if (options.method === 'GET') {
      return new Response(objects.get(pathname.split('/recordings/')[1]));
    } else if (pathname.startsWith('/storage/v1/object/recordings/')) {
      objects.set(pathname.split('/recordings/')[1],options.body);
    } else assert.fail(pathname);
    return new Response(null,{status:204});
  });
  await cloud.login('user@example.org','123456');
  const chat = {id:'chat',messages:[{role:'user',text:'Hi',audio:new Blob(['original'])}]};
  await cloud.save(chat);
  assert.match(saved.messages[0].audio,/^user\/chat\//);
  const loaded = await cloud.restore(saved);
  assert.equal(await loaded.messages[0].audio.text(),'original');
  await cloud.save(loaded);
  assert.equal(objects.size,1);
  await assert.rejects(cloud.restore({...saved,id:'other'}));
  await cloud.remove(saved);
  assert.equal(objects.size,0);
  assert.equal(saved,null);
});
