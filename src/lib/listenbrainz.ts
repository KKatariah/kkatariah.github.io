// ListenBrainz records what Spotify plays. Reading it needs no API key, only a username,
// and it allows browser requests, so pages fetch it straight from the browser.
// Set NEXT_PUBLIC_LISTENBRAINZ_USER in .env.local.
export const LISTENBRAINZ_USER = process.env.NEXT_PUBLIC_LISTENBRAINZ_USER ?? "";
export const listenbrainzConfigured = Boolean(LISTENBRAINZ_USER);

const API = "https://api.listenbrainz.org/1";

export type Track = {
	name: string;
	artist: string;
	url: string;
	album?: string;
	image?: string;
	nowPlaying?: boolean;
	/** Unix seconds; absent while the track is still playing */
	playedAt?: number;
	playcount?: number;
};

/** ListenBrainz stat ranges. week/month/year are the last full week, month and year. */
export type Period = "week" | "month" | "year" | "all_time";

type MbidMapping = {
	caa_id?: number;
	caa_release_mbid?: string;
	recording_mbid?: string;
	url_rels?: { type: string; url: string }[];
};

type TrackMetadata = {
	track_name: string;
	artist_name: string;
	release_name?: string;
	additional_info?: { origin_url?: string; spotify_id?: string };
	mbid_mapping?: MbidMapping;
};

type Listen = { listened_at?: number; track_metadata: TrackMetadata };

type StatRecording = {
	track_name: string;
	artist_name: string;
	release_name?: string;
	listen_count: number;
	recording_mbid?: string;
	caa_id?: number;
	caa_release_mbid?: string;
};

/** Returns the JSON payload, or null when ListenBrainz has nothing yet (HTTP 204). */
async function call(path: string) {
	const response = await fetch(`${API}${path}`);
	if (response.status === 204) return null;
	const json = await response.json();
	if (!response.ok) throw new Error(json.error ?? `ListenBrainz returned ${response.status}`);
	return json.payload;
}

const user = () => encodeURIComponent(LISTENBRAINZ_USER);

function coverArt(caaId?: number, releaseMbid?: string) {
	return caaId && releaseMbid ? `https://coverartarchive.org/release/${releaseMbid}/front-250` : undefined;
}

/** A Spotify link when ListenBrainz knows one, otherwise a Spotify search for the track. */
function trackUrl(name: string, artist: string, meta?: TrackMetadata) {
	const spotify =
		meta?.mbid_mapping?.url_rels?.find((rel) => rel.url.startsWith("https://open.spotify.com/"))?.url ??
		(meta?.additional_info?.origin_url?.startsWith("https://open.spotify.com/")
			? meta.additional_info.origin_url
			: undefined) ??
		(meta?.additional_info?.spotify_id?.startsWith("https://open.spotify.com/")
			? meta.additional_info.spotify_id
			: undefined);
	return spotify ?? `https://open.spotify.com/search/${encodeURIComponent(`${name} ${artist}`)}`;
}

function toTrack(listen: Listen, nowPlaying: boolean): Track {
	const meta = listen.track_metadata;
	return {
		name: meta.track_name,
		artist: meta.artist_name,
		url: trackUrl(meta.track_name, meta.artist_name, meta),
		album: meta.release_name || undefined,
		image: coverArt(meta.mbid_mapping?.caa_id, meta.mbid_mapping?.caa_release_mbid),
		nowPlaying,
		playedAt: nowPlaying ? undefined : listen.listened_at,
	};
}

/**
 * The track playing right now, or the last one played.
 * Asks for both at once; if one request fails, answers from the other. Throws only if both fail.
 */
export async function getLatestTrack(): Promise<Track | null> {
	const [playing, recent] = await Promise.allSettled([
		call(`/user/${user()}/playing-now`),
		call(`/user/${user()}/listens?count=1`),
	]);
	if (playing.status === "rejected" && recent.status === "rejected") throw recent.reason;
	const current: Listen | undefined = playing.status === "fulfilled" ? playing.value?.listens?.[0] : undefined;
	const last: Listen | undefined = recent.status === "fulfilled" ? recent.value?.listens?.[0] : undefined;
	// Nothing playing and the history request failed: we can't tell what was last played
	if (!current && recent.status === "rejected") throw recent.reason;
	if (current) {
		const track = toTrack(current, true);
		// "Playing now" entries carry no cover art; borrow it from the last listen when it's the same song
		if (!track.image && last && last.track_metadata.track_name === track.name)
			track.image = toTrack(last, false).image;
		return track;
	}
	return last ? toTrack(last, false) : null;
}

export async function getTopTracks(period: Period, limit = 10): Promise<Track[]> {
	const payload = await call(`/stats/user/${user()}/recordings?range=${period}&count=${limit}`);
	const recordings: StatRecording[] = payload?.recordings ?? [];
	return recordings.map((track) => ({
		name: track.track_name,
		artist: track.artist_name,
		url: trackUrl(track.track_name, track.artist_name),
		album: track.release_name,
		image: coverArt(track.caa_id, track.caa_release_mbid),
		playcount: track.listen_count,
	}));
}
