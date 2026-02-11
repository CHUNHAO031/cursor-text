/**
 * 模拟会话与消息数据
 * 会话 id、名称、头像首字母、未读数、消息数组
 */

(function (global) {
  var now = Date.now();
  var hour = 60 * 60 * 1000;
  var day = 24 * hour;

  var conversations = [
    {
      id: '1',
      name: '张三',
      avatarLetter: '张',
      unread: 2,
      messages: [
        { id: 'm1', fromMe: false, text: '在吗？', time: now - 2 * hour },
        { id: 'm2', fromMe: true, text: '在的，什么事？', time: now - 1.9 * hour },
        { id: 'm3', fromMe: false, text: '明天一起吃饭吧', time: now - 1.8 * hour },
        { id: 'm4', fromMe: true, text: '好啊，几点？', time: now - 1.7 * hour },
        { id: 'm5', fromMe: false, text: '晚上六点，老地方见', time: now - 1.6 * hour },
        { id: 'm6', fromMe: true, text: '行，到时候见', time: now - 1.5 * hour },
      ],
    },
    {
      id: '2',
      name: '李四',
      avatarLetter: '李',
      unread: 0,
      messages: [
        { id: 'm7', fromMe: true, text: '文件发你了', time: now - 5 * hour },
        { id: 'm8', fromMe: false, text: '收到，谢谢', time: now - 4.9 * hour },
        { id: 'm9', fromMe: false, text: '看了下，第三页需要改一下', time: now - 4.8 * hour },
        { id: 'm10', fromMe: true, text: '好的，我改完再发你', time: now - 4.7 * hour },
      ],
    },
    {
      id: '3',
      name: '产品群',
      avatarLetter: '群',
      unread: 5,
      messages: [
        { id: 'm11', fromMe: false, text: '大家同步下进度', time: now - 1 * day },
        { id: 'm12', fromMe: true, text: '前端页面差不多了', time: now - 1 * day + 10 * 60000 },
        { id: 'm13', fromMe: false, text: '后端接口明天给', time: now - 1 * day + 15 * 60000 },
        { id: 'm14', fromMe: false, text: '设计稿已更新', time: now - 1 * day + 20 * 60000 },
        { id: 'm15', fromMe: true, text: '收到', time: now - 1 * day + 25 * 60000 },
      ],
    },
    {
      id: '4',
      name: '王五',
      avatarLetter: '王',
      unread: 0,
      messages: [
        { id: 'm16', fromMe: false, text: '推荐一个餐厅', time: now - 3 * day },
        { id: 'm17', fromMe: false, text: 'https://example.com/pic.jpg', time: now - 3 * day, image: true },
        { id: 'm18', fromMe: true, text: '看着不错，周末去试试', time: now - 3 * day + hour },
      ],
    },
    {
      id: '5',
      name: '小六',
      avatarLetter: '六',
      unread: 0,
      messages: [
        { id: 'm19', fromMe: false, text: '嗨', time: now - 30 * 60000 },
        { id: 'm20', fromMe: true, text: '嗨～', time: now - 28 * 60000 },
      ],
    },
  ];

  /**
   * 获取会话列表（用于展示，含最后一条与时间）
   */
  function getConversationList() {
    return conversations.map(function (c) {
      var last = c.messages[c.messages.length - 1];
      var preview = last ? (last.image ? '[图片]' : last.text) : '';
      return {
        id: c.id,
        name: c.name,
        avatarLetter: c.avatarLetter,
        unread: c.unread,
        lastPreview: preview,
        lastTime: last ? last.time : 0,
      };
    });
  }

  /**
   * 根据 id 获取会话（含完整 messages）
   */
  function getConversationById(id) {
    for (var i = 0; i < conversations.length; i++) {
      if (conversations[i].id === id) return conversations[i];
    }
    return null;
  }

  /**
   * 向指定会话追加一条己方消息
   */
  function appendMessage(conversationId, text) {
    var c = getConversationById(conversationId);
    if (!c) return null;
    var msg = {
      id: 'm-' + Date.now(),
      fromMe: true,
      text: text,
      time: Date.now(),
    };
    c.messages.push(msg);
    return msg;
  }

  /**
   * 清除某会话未读数（可选）
   */
  function clearUnread(conversationId) {
    var c = getConversationById(conversationId);
    if (c) c.unread = 0;
  }

  global.MessagingData = {
    getConversationList: getConversationList,
    getConversationById: getConversationById,
    appendMessage: appendMessage,
    clearUnread: clearUnread,
  };
})(typeof window !== 'undefined' ? window : this);
