
const API = {
  endpoint: 'https://api.openai.com/v1',
  key: '',
  model: 'gpt-4o-mini',
  userName: '',

  async call(messages) {
    if (!this.key) throw new Error('请先在设置中填写 API Key');
    const resp = await fetch(`${this.endpoint}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.key}`
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.7,
        max_tokens: 2000
      })
    });
    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`API 请求失败 (${resp.status}): ${err}`);
    }
    const data = await resp.json();
    return data.choices[0].message.content;
  },

  async loadSettings() {
    try {
      const saved = localStorage.getItem('memoir_settings');
      if (saved) {
        const s = JSON.parse(saved);
        this.endpoint = s.endpoint || this.endpoint;
        this.key = s.key || '';
        this.model = s.model || this.model;
        this.userName = s.userName || '';
      }
    } catch (e) { /* ignore */ }
  },

  async saveSettings(opts) {
    Object.assign(this, opts);
    localStorage.setItem('memoir_settings', JSON.stringify({
      endpoint: this.endpoint,
      key: this.key,
      model: this.model,
      userName: this.userName
    }));
  },

  async generateQuestions(previousMemoirs, mode) {
    const name = this.userName || '您';
    const isFamily = mode === 'family';
    const role = isFamily ? name + '的亲人' : name;
    const selfPrompt = isFamily
      ? '帮助' + name + '回忆' + name + '的亲人的往事，引导' + name + '讲述亲人的人生故事'
      : '帮助' + name + '回忆' + name + '自己的人生往事，引导' + name + '讲述人生故事';
    const systemPrompt = '你是一个温暖亲切的回忆引导者，正在' + selfPrompt + '。'
      + '请根据已知信息，生成2-3个简单、具体、温暖的提问。问题要亲切自然，像晚辈在聊天一样。每个问题一行，不要序号。';
    const userPrompt = previousMemoirs && previousMemoirs.length > 0
      ? '以下是已经完成的回忆内容：\n' + previousMemoirs.join('\n---\n') + '\n\n请根据这些内容，生成2-3个接下来的回忆话题，引导' + name + '继续讲述。'
      : '请生成2-3个简单温暖的提问，引导' + name + '回忆' + (isFamily ? '亲人的' : '自己的') + '人生故事。从童年回忆开始。';
    const text = await this.call([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ]);
    return text.split('\n').filter(l => l.trim().length > 0).slice(0, 5);
  },

  async organizeMemoir(transcript, userName, mode) {
    const name = userName || this.userName || '老人';
    const isFamily = mode === 'family';
    const perspective = isFamily ? '以' + name + '的口吻讲述亲人的故事' : '以' + name + '的口吻讲述自己的故事';
    const systemPrompt = '你是一位温柔的回忆录整理者。请将' + name + '口述的零散内容整理成一段通顺、温暖的第一人称回忆文字。\n\n'
      + '要求：\n1. 保持第一人称"我"\n2. 保留口述的语气和情感\n3. 将碎片内容自然串联，补充过渡\n'
      + '4. 按逻辑整理顺序，不改变原意\n5. 语言平实温暖\n6. 内容很短时可适当拓展使其更完整\n'
      + '7. 不要添加口述中没有的虚构细节\n8. ' + perspective;
    const text = await this.call([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: '以下是' + name + '的口述内容：\n\n' + transcript }
    ]);
    return text;
  },

  async organizeMultipleMemoirs(memoirs, userName, mode, existingMemoir) {
    const name = userName || this.userName || '老人';
    const isFamily = mode === 'family';
    const perspective = isFamily ? '以' + name + '的口吻讲述亲人的故事' : '以' + name + '的口吻讲述自己的故事';

    if (existingMemoir && existingMemoir.trim()) {
      // 增量整理：把新记录融合到已有回忆录中
      const newContent = memoirs.map(m => '【' + m.title + '】\n' + m.content).join('\n\n---\n\n');
      const systemPrompt = '你是一位温柔的回忆录整理者。用户已经有一份整理好的回忆录，现在又有一些新的回忆片段需要融合进去。\n\n'
        + '要求：\n1. 把新内容自然地融合到已有回忆录中，保持连贯\n2. 保持第一人称"我"\n3. 按时间或逻辑顺序插入新内容\n'
        + '4. 不重复已有内容\n5. 语言平实温暖\n6. ' + perspective;
      const text = await this.call([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: '以下是已有的回忆录：\n\n' + existingMemoir + '\n\n---\n\n以下是新的回忆片段，请融合到上面的回忆录中：\n\n' + newContent }
      ]);
      return text;
    } else {
      // 首次整理：把所有记录整理成一篇完整的回忆录
      const allContent = memoirs.map(m => '【' + m.title + '】\n' + m.content).join('\n\n---\n\n');
      const systemPrompt = '你是一位温柔的回忆录整理者。请将以下多段回忆片段整理成一篇完整、连贯、温暖的第一人称回忆录。\n\n'
        + '要求：\n1. 保持第一人称"我"\n2. 保留口述的语气和情感\n3. 将多段内容自然串联，补充过渡\n'
        + '4. 按逻辑或时间顺序整理\n5. 语言平实温暖\n6. 不要添加没有的虚构细节\n7. ' + perspective;
      const text = await this.call([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: '以下是多段回忆片段：\n\n' + allContent }
      ]);
      return text;
    }
  }
};
