import { ConditionalCheckFailedException, DeleteItemCommand, DynamoDBClient, GetItemCommand, PutItemCommand, ScanCommand } from '@aws-sdk/client-dynamodb';

// Một bảng nhỏ: dòng 'home' giữ toàn bộ sổ, mỗi thiết bị nhận thông báo là một dòng 'push#...'.
export function dynamoStore(table, client = new DynamoDBClient({})) {
  return {
    async getHome() {
      const r = await client.send(new GetItemCommand({ TableName: table, Key: { pk: { S: 'home' } }, ConsistentRead: true }));
      return r.Item ? JSON.parse(r.Item.doc.S) : null;
    },
    async putHome(home, expected) {
      try {
        await client.send(new PutItemCommand({
          TableName: table,
          Item: { pk: { S: 'home' }, rev: { N: String(home.rev) }, doc: { S: JSON.stringify(home) } },
          ...(expected === null
            ? { ConditionExpression: 'attribute_not_exists(pk)' }
            : { ConditionExpression: 'rev = :r', ExpressionAttributeValues: { ':r': { N: String(expected) } } }),
        }));
        return true;
      } catch (e) {
        if (e instanceof ConditionalCheckFailedException) return false;
        throw e;
      }
    },
    async listSubs() {
      const out = [];
      let from;
      do {
        const r = await client.send(new ScanCommand({ TableName: table, FilterExpression: 'begins_with(pk, :p)', ExpressionAttributeValues: { ':p': { S: 'push#' } }, ExclusiveStartKey: from }));
        out.push(...r.Items.map((i) => JSON.parse(i.doc.S)));
        from = r.LastEvaluatedKey;
      } while (from);
      return out;
    },
    async putSub(sub) {
      await client.send(new PutItemCommand({ TableName: table, Item: { pk: { S: `push#${sub.id}` }, doc: { S: JSON.stringify(sub) } } }));
    },
    async delSub(id) {
      await client.send(new DeleteItemCommand({ TableName: table, Key: { pk: { S: `push#${id}` } } }));
    },
  };
}
