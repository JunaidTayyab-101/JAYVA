import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

const location = process.env.JAYVA_PGLITE_MODULE;
test('checkout retries are atomic, scoped to the buyer, and keep COD pending', { skip: !location }, async () => {
  const { PGlite } = await import(pathToFileURL(location).href);
  const db = new PGlite();
  try {
    await db.exec(`
      create schema auth;
      create role anon;
      create role authenticated;
      create role service_role;
      grant usage on schema auth to authenticated;
      create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $body$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $body$;
    `);
    const schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
    await db.exec(schema.replace('create extension if not exists pgcrypto;', ''));
    await db.exec(await readFile(new URL('../migrations/20261218000001_checkout_retry.sql', import.meta.url), 'utf8'));
    await db.exec(await readFile(new URL('../migrations/20261218000002_guard_profile_identity.sql', import.meta.url), 'utf8'));
    await db.exec(`insert into auth.users values ('00000000-0000-4000-8000-000000000001','first@example.test','{}'),('00000000-0000-4000-8000-000000000002','second@example.test','{}'); insert into public.categories (slug,name) values ('test','Test'); insert into public.products (slug,name,brand,category_slug,price,stock) values ('test-product','Test product','Test','test',1200,3);`);
    const buyer = '00000000-0000-4000-8000-000000000001';
    const other = '00000000-0000-4000-8000-000000000002';
    const key = '00000000-0000-4000-8000-000000000003';
    const session = id => db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    const createShop = (owner, slug, status = 'pending', verified = false) => db.query(
      'insert into public.shops (owner_id, slug, name, status, verified) values ($1,$2,$2,$3,$4) returning status',
      [owner, slug, status, verified],
    );
    await db.exec('grant select, insert on public.shops to authenticated; grant select, update on public.profiles to authenticated');
    await session(buyer);
    await db.exec(`alter policy "shops seller insert" on public.shops with check (
      owner_id = auth.uid() and status = 'pending' and exists (
        select 1 from public.profiles where id = auth.uid() and role = 'seller'
      )
    )`);
    await db.exec('set role authenticated');
    await assert.rejects(createShop(buyer, 'linked-shop'), /row-level security/);
    await db.exec('reset role');
    await db.exec(await readFile(new URL('../migrations/20261218000003_linked_shop_registration.sql', import.meta.url), 'utf8'));
    await db.exec('set role authenticated');
    await assert.rejects(createShop(other, 'wrong-owner'), /row-level security/);
    await assert.rejects(createShop(buyer, 'unapproved', 'approved'), /row-level security/);
    await assert.rejects(createShop(buyer, 'false-verification', 'pending', true), /row-level security/);
    assert.equal((await createShop(buyer, 'linked-shop')).rows[0].status, 'pending');
    await assert.rejects(createShop(buyer, 'duplicate-shop'), /row-level security|unique constraint/);
    await db.query('update public.profiles set is_seller = true where id = auth.uid()');
    await session(other);
    await assert.rejects(db.query('update public.profiles set is_seller = true where id = auth.uid()'), /existing shop/);
    await db.exec('reset role');
    await session('');
    const order = quantity => db.query('select public.place_order_once($1::jsonb,$2::jsonb,$3) receipt', [
      JSON.stringify({ name: 'Test Buyer', city: 'Lahore', address: 'Local test', phone: '03000000000' }),
      JSON.stringify([{ slug: 'test-product', qty: quantity, size: '' }]), key
    ]).then(result => result.rows[0].receipt);
    await assert.rejects(order(1), /Buyer sign-in required/);
    await session(buyer);
    await db.exec('set role authenticated;');
    await assert.rejects(db.query("update public.profiles set email = 'changed@example.test' where id = auth.uid()"), /identity changes/);
    await assert.rejects(db.query('update public.profiles set is_buyer = false where id = auth.uid()'), /Buyer access/);
    await db.query("update public.profiles set name = 'Test profile' where id = auth.uid()");
    const [first, retry] = await Promise.all([order(2), order(2)]);
    assert.equal(first.orderNumber, retry.orderNumber);
    assert.equal(first.subtotal, 2400);
    assert.equal(first.paymentStatus, 'Pending');
    await assert.rejects(order(1), /CHECKOUT_REQUEST_MISMATCH/);
    await assert.rejects(db.query('select * from public.checkout_requests'), /permission denied/);
    await db.exec('reset role;');
    let stock = await db.query("select stock from public.products where slug='test-product'");
    assert.equal(stock.rows[0].stock, 1);
    await session(other);
    await db.exec('set role authenticated;');
    await assert.rejects(order(2), /INSUFFICIENT_STOCK/);
    const second = await order(1);
    assert.notEqual(second.orderNumber, first.orderNumber);
    await db.exec('reset role;');
    stock = await db.query("select stock from public.products where slug='test-product'");
    assert.equal(stock.rows[0].stock, 0);
  } finally { await db.close(); }
});
