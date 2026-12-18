import React, { useEffect } from 'react';
import { useVideoPlayer, VideoView } from 'expo-video';

// Plays when `active && !paused`. Parent decides which item is active (e.g. the visible one in a list).
export default function VideoPlayer({
  uri, active = true, paused = false, loop = true, muted = false, controls = false, fit = 'cover', style,
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = loop;
    p.muted = muted;
  });

  useEffect(() => {
    if (active && !paused) player.play();
    else player.pause();
  }, [active, paused, player]);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  return <VideoView player={player} style={style} contentFit={fit} nativeControls={controls} />;
}
