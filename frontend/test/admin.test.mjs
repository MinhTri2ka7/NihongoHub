import assert from 'node:assert/strict';
import test from 'node:test';
import { saveProductSchema, productSchema, imageReadySchema, overviewSchema, pageSchema } from '../src/features/admin/schemas/admin.schema.ts';
import { userSchema } from '../src/features/auth/schemas/auth.schema.ts';

const input = { slug: 'tu-vung-n5', title: 'Từ vựng N5', japaneseTitle: '単語', category: 'ebook', level: 'N5', pages: 100, priceVnd: 79000, stockQuantity: 10, description: '', contents: ['Ôn tập'], status: 'draft' };
test('admin forms reject unsafe stock, price, slug and unconfirmed cover identifiers', () => {
  assert.equal(saveProductSchema.safeParse(input).success,true);
  for(const override of [{ stockQuantity:-1 },{ stockQuantity:1.5 },{ priceVnd:2147483648 },{ pages:0 },{ slug:'../../overwrite' },{ coverImageId:'pending-object-key' },{ title:'   ' }]) {
    assert.equal(saveProductSchema.safeParse({...input,...override}).success,false);
  }
});
test('admin UI cannot treat PENDING upload responses as a usable cover', () => {
  const imageId='c74b33c0-a9a2-4f1e-8c4f-d3004a36b101';
  assert.equal(imageReadySchema.safeParse({imageId,status:'PENDING',uploadUrl:'https://upload.invalid'}).success,false);
  assert.equal(imageReadySchema.parse({imageId,status:'READY',imagePath:`/admin/market/images/${imageId}`}).status,'READY');
});
test('profile role remains validated and missing legacy role never becomes admin', () => {
  const profile={id:'user',email:'user@example.test',displayName:null};
  assert.equal(userSchema.parse(profile).role,undefined);
  assert.equal(userSchema.parse({...profile,role:'admin'}).role,'admin');
  assert.equal(userSchema.safeParse({...profile,role:'superadmin'}).success,false);
});
test('admin response validation preserves aggregate precision and rejects invalid catalog rows', () => {
  assert.equal(overviewSchema.parse({products:1,published:1,draft:0,paidOrders:1,revenueVnd:'9007199254740993'}).revenueVnd,'9007199254740993');
  assert.equal(pageSchema(productSchema).safeParse({items:[{...input,id:'id',createdAt:'now',updatedAt:'now',coverImageId:null,stockQuantity:null}],total:1,page:1,pageSize:20}).success,false);
});
