import WantedPost from '../models/WantedPost.js';
import Item from '../models/Item.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { toDay, today } from '../utils/dateRange.js';
import { isBlockedBetween, sortParticipants } from '../utils/blocks.js';
import { notify } from '../utils/notify.js';

export const listWanted = asyncHandler(async (req, res) => {
  const filter = { status: 'open', neededBy: { $gte: today() } };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.mine === 'true' && req.user) {
    filter.requester = req.user._id;
    delete filter.neededBy;
    delete filter.status;
  }
  const posts = await WantedPost.find(filter)
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('requester', 'name avatar college department ratingAvg ratingCount createdAt');
  res.json({ success: true, data: { posts } });
});

export const createWanted = asyncHandler(async (req, res) => {
  const neededBy = toDay(req.body.neededBy);
  if (neededBy < today()) {
    throw new ApiError(400, 'Needed-by date cannot be in the past', { neededBy: 'Choose today or a future date' });
  }
  const post = await WantedPost.create({
    requester: req.user._id,
    title: req.body.title,
    category: req.body.category,
    notes: req.body.notes || '',
    neededBy,
    campusArea: req.body.campusArea,
    status: 'open',
  });
  await post.populate('requester', 'name avatar college department ratingAvg ratingCount createdAt');
  res.status(201).json({ success: true, data: { post } });
});

export const closeWanted = asyncHandler(async (req, res) => {
  const post = await WantedPost.findById(req.params.id);
  if (!post) throw new ApiError(404, 'Post not found');
  if (String(post.requester) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only close your own wanted post');
  }
  post.status = 'closed';
  await post.save();
  res.json({ success: true, data: { post } });
});

// "I have this" — opens a conversation with the poster, optionally linking one of the responder's listings.
export const respondToWanted = asyncHandler(async (req, res) => {
  const post = await WantedPost.findById(req.params.id);
  if (!post || post.status !== 'open') throw new ApiError(404, 'Wanted post not found or closed');
  if (String(post.requester) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot respond to your own wanted post');
  }
  if (await isBlockedBetween(req.user._id, post.requester)) {
    throw new ApiError(403, 'Messaging is blocked between you and this user');
  }

  let linkedItem = null;
  if (req.body.itemId) {
    linkedItem = await Item.findOne({ _id: req.body.itemId, owner: req.user._id, status: 'active' });
    if (!linkedItem) throw new ApiError(404, 'Selected listing not found');
  }

  const participants = sortParticipants(req.user._id, post.requester);
  let conv = await Conversation.findOne({
    participants: { $all: participants },
    ...(linkedItem ? { item: linkedItem._id } : { wantedPost: post._id }),
  });
  if (!conv) {
    conv = await Conversation.create({
      participants,
      item: linkedItem ? linkedItem._id : null,
      wantedPost: post._id,
      lastMessageAt: new Date(),
    });
  }

  const text = linkedItem
    ? `${req.user.name} responded to "${post.title}" with their listing "${linkedItem.title}".`
    : `${req.user.name} says they may have "${post.title}" available to lend.`;
  await Message.create({ conversation: conv._id, sender: null, kind: 'system', text });
  conv.lastMessageText = text;
  conv.lastMessageAt = new Date();
  await conv.save();
  await notify(post.requester, 'message_received', text, `/messages?c=${conv._id}`);

  res.status(200).json({ success: true, data: { conversationId: conv._id } });
});
