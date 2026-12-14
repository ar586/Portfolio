'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Award,
    ChevronDown,
    ChevronUp,
    Calendar,
    Clock,
    ExternalLink,
    TrendingUp,
    Tag,
    Terminal,
} from 'lucide-react';
import { SiCodeforces } from 'react-icons/si';
import {
    ResponsiveContainer,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts';
import api from '../lib/api';

interface RatingBucket {
    label: string;
    tier: string;
    count: number;
}

interface TagCount {
    tag: string;
    count: number;
}

interface RatingPoint {
    contestId: number;
    contestName: string;
    rank: number;
    oldRating: number;
    newRating: number;
    timestamp: number;
}

interface CodeforcesStats {
    handle: string;
    rating: number;
    max_rating: number;
    rank: string;
    max_rank: string;
    contests_count: number;
    total_solved: number;
    total_submissions: number;
    rating_buckets: RatingBucket[];
    top_tags: TagCount[];
    rating_history: RatingPoint[];
}

interface CodeforcesSubmission {
    id: number;
    contestId: number;
    index: string;
    name: string;
    rating?: number;
    tags: string[];
    language: string;
    timestamp: number;
}

const HATCH_BG =
    "bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPjxyZWN0IHdpZHRoPSI0IiBoZWlnaHQ9IjQiIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMCIvPjxsaW5lIHgxPSIwIiB5MT0iNCIgeDI9IjQiIHkyPSIwIiBzdHJva2U9IiMxMTEiIHN0cm9rZS13aWR0aD0iMSIvPjwvc3ZnPg==')]";

export default function Codeforces() {
    const [stats, setStats] = useState<CodeforcesStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [expanded, setExpanded] = useState(false);
    const [heatmap, setHeatmap] = useState<Record<string, number> | null>(null);
    const [recentSubs, setRecentSubs] = useState<CodeforcesSubmission[]>([]);
    const [detailsLoading, setDetailsLoading] = useState(false);

    useEffect(() => {
        api.getCodeforcesStats('ar586')
            .then((res) => {
                setStats(res.data);
                setLoading(false);
            })
            .catch((err) => {
                console.error('Failed to fetch Codeforces stats:', err);
                setLoading(false);
            });
    }, []);

    const toggleExpand = () => {
        if (!expanded && !heatmap) {
            setDetailsLoading(true);
            Promise.all([
                api.getCodeforcesHeatmap('ar586'),
                api.getCodeforcesRecent('ar586'),
            ])
                .then(([heatmapRes, recentRes]) => {
                    const calendarData =
                        heatmapRes.data?.data?.submissionCalendar ||
                        heatmapRes.data?.submissionCalendar ||
                        {};
                    setHeatmap(calendarData);
                    setRecentSubs(recentRes.data?.recentSubmissions || []);
                    setDetailsLoading(false);
                })
                .catch((err) => {
                    console.error('Failed to fetch Codeforces details:', err);
                    setDetailsLoading(false);
                });
        }
        setExpanded(!expanded);
    };

    const getBucketPercentage = (count: number, maxCount: number) => {
        if (maxCount <= 0) return 0;
        return Math.round((count / maxCount) * 100);
    };

    const renderHeatmap = () => {
        if (!heatmap) return null;

        const dateSubmissions: Record<string, number> = {};
        Object.entries(heatmap).forEach(([key, cnt]) => {
            if (/^\d+$/.test(key)) {
                const date = new Date(parseInt(key, 10) * 1000);
                const dateKey = date.toISOString().split('T')[0];
                dateSubmissions[dateKey] = (dateSubmissions[dateKey] || 0) + cnt;
            } else {
                dateSubmissions[key] = (dateSubmissions[key] || 0) + cnt;
            }
        });

        const getLevelColor = (count: number) => {
            if (count === 0) return 'bg-surface border border-text-main/10';
            if (count <= 2) return 'bg-text-main/30 border border-text-main/30';
            if (count <= 5) return `${HATCH_BG} border border-text-main/60`;
            if (count <= 8) return 'bg-text-main/80 border border-text-main';
            return 'bg-text-main border border-text-main';
        };

        const today = new Date();
        const totalDays = 365;
        const startDate = new Date(today);
        startDate.setDate(today.getDate() - totalDays);
        startDate.setDate(startDate.getDate() - startDate.getDay());

        const weeks: Array<Array<{ date: Date; count: number; color: string } | null>> = [];
        let currentWeek: Array<{ date: Date; count: number; color: string } | null> = [];
        const currentDate = new Date(startDate);

        while (currentDate <= today || currentWeek.length > 0) {
            if (currentDate > today && currentWeek.length === 7) break;

            const dateKey = currentDate.toISOString().split('T')[0];
            const count = dateSubmissions[dateKey] || 0;

            currentWeek.push({
                date: new Date(currentDate),
                count,
                color: getLevelColor(count),
            });

            if (currentWeek.length === 7) {
                weeks.push(currentWeek);
                currentWeek = [];
            }

            currentDate.setDate(currentDate.getDate() + 1);
        }

        if (currentWeek.length > 0) {
            while (currentWeek.length < 7) {
                currentWeek.push(null);
            }
            weeks.push(currentWeek);
        }

        return (
            <div className="flex flex-col gap-1 overflow-x-auto pb-4">
                <div className="flex gap-[2px]">
                    {weeks.map((week, wIndex) => (
                        <div key={wIndex} className="flex flex-col gap-[2px]">
                            {week.map((day, dIndex) => {
                                if (!day) return <div key={dIndex} className="w-3 h-3" />;
                                return (
                                    <div
                                        key={dIndex}
                                        className={`w-3 h-3 rounded-none ${day.color} hover:ring-2 hover:ring-text-main hover:z-10 relative cursor-crosshair transition-none`}
                                        title={`${day.date.toDateString()}: ${day.count} submissions`}
                                    />
                                );
                            })}
                        </div>
                    ))}
                </div>
                <div className="flex justify-between text-[10px] tracking-[0.2em] font-bold uppercase text-text-main px-1 mt-3">
                    <span>Sparse</span>
                    <div className="flex gap-1 items-center">
                        <div className="w-3 h-3 bg-surface border border-text-main/10" />
                        <div className="w-3 h-3 bg-text-main/30 border border-text-main/30" />
                        <div className={`w-3 h-3 ${HATCH_BG} border border-text-main/60`} />
                        <div className="w-3 h-3 bg-text-main/80 border border-text-main" />
                        <div className="w-3 h-3 bg-text-main border border-text-main" />
                    </div>
                    <span>Dense</span>
                </div>
            </div>
        );
    };

    const buckets = stats?.rating_buckets || [];
    const maxBucketCount = Math.max(...buckets.map((b) => b.count), 1);

    const chartData = (stats?.rating_history || []).map((item, idx) => ({
        index: `#${idx + 1}`,
        rating: item.newRating,
        contestName: item.contestName,
        rank: item.rank,
        delta: item.newRating - item.oldRating,
        date: new Date(item.timestamp * 1000).toLocaleDateString(),
    }));

    const barPatterns = [
        `${HATCH_BG} bg-repeat`,
        'bg-text-main/40',
        'bg-text-main/75',
        'bg-text-main',
    ];

    return (
        <section id="codeforces" className="py-12 md:py-20 border-b-4 border-text-main bg-primary text-text-main">
            <div className="container max-w-6xl mx-auto px-4 md:px-8">
                {/* Header */}
                <div className="flex flex-col items-center mb-10 border-b-[3px] border-text-main pb-4">
                    <h2 className="text-4xl md:text-5xl lg:text-[4rem] font-black font-serif uppercase tracking-tight text-center leading-none">
                        Competitive Standings
                    </h2>
                    <p className="mt-4 text-[10px] md:text-xs tracking-[0.3em] font-sans font-bold uppercase text-center border-y border-text-main py-2 inline-flex items-center gap-2 px-8 md:px-12">
                        <SiCodeforces className="w-3.5 h-3.5" />
                        <span>Codeforces Contests & Rating Telemetry — @ar586</span>
                    </p>
                </div>

                {loading ? (
                    <div className="flex justify-center items-center h-64 font-serif italic text-xl">
                        Compiling tournament standings...
                    </div>
                ) : !stats ? (
                    <div className="border-2 border-text-main p-8 text-center font-serif italic text-lg bg-surface">
                        Tournament wire temporarily offline. Visit{' '}
                        <a
                            href="https://codeforces.com/profile/ar586"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline font-bold not-italic"
                        >
                            codeforces.com/profile/ar586
                        </a>
                        .
                    </div>
                ) : (
                    <div className="max-w-5xl mx-auto">
                        {/* Main Stats Block */}
                        <div className="border-[3px] border-text-main bg-surface p-1 shadow-[8px_8px_0px_#111] mb-12">
                            <div className="border border-text-main bg-primary border-dashed p-8 md:p-12 pb-0 md:pb-0">
                                <div className="grid grid-cols-1 md:grid-cols-12 md:gap-12 relative overflow-hidden">
                                    {/* Left: Rating & Solved */}
                                    <div className="text-center md:text-left flex flex-col items-center md:items-start md:col-span-5 md:border-r-2 border-text-main border-dashed md:pr-12 md:pb-12 pb-8 border-b-2 md:border-b-0 mb-8 md:mb-0">
                                        <div className="flex items-center gap-3 mb-6 border-[1.5px] border-text-main px-4 py-2 shadow-[2px_2px_0px_rgba(0,0,0,1)] bg-surface">
                                            <Award className="w-5 h-5" />
                                            <span className="text-[10px] font-bold tracking-[0.25em] uppercase">
                                                {stats.rank || 'Unrated'}
                                            </span>
                                        </div>

                                        <div className="font-serif font-black text-5xl md:text-6xl leading-none mb-2">
                                            {stats.rating ?? 'N/A'}
                                        </div>
                                        <div className="text-[10px] font-bold tracking-[0.2em] uppercase text-accent mb-6">
                                            Peak {stats.max_rating} · {stats.contests_count} Contests
                                        </div>

                                        <div className="w-full h-px bg-text-main mb-6" />

                                        <div className="text-[4.5rem] lg:text-[5.5rem] font-black font-serif tracking-tighter leading-none mb-2">
                                            {stats.total_solved}
                                        </div>
                                        <div className="text-[10px] font-bold tracking-[0.2em] uppercase text-text-main mb-6">
                                            Problems Conquered
                                        </div>

                                        <a
                                            href={`https://codeforces.com/profile/${stats.handle}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="font-bold text-xs tracking-widest uppercase flex items-center gap-2 hover:underline group"
                                        >
                                            Inspect Full Record{' '}
                                            <ExternalLink className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                                        </a>
                                    </div>

                                    {/* Right: Problem Rating Breakdown */}
                                    <div className="flex flex-col justify-center gap-6 md:col-span-7 pb-8 md:pb-12 h-full">
                                        <div className="flex items-center justify-between border-b-2 border-text-main pb-2">
                                            <span className="text-xs font-black tracking-[0.2em] uppercase">
                                                Problem Rating Tiers
                                            </span>
                                            <span className="text-[10px] font-bold tracking-widest uppercase text-accent">
                                                {stats.total_submissions} Submissions
                                            </span>
                                        </div>

                                        {buckets.map((bucket, idx) => (
                                            <div key={bucket.label} className="space-y-2">
                                                <div className="flex justify-between items-end border-b border-text-main pb-1">
                                                    <span className="text-[10px] font-bold tracking-[0.2em] uppercase">
                                                        {bucket.tier} · {bucket.label}
                                                    </span>
                                                    <span className="font-serif font-black text-2xl">
                                                        {bucket.count}{' '}
                                                        <span className="text-xs font-sans font-normal italic">
                                                            solved
                                                        </span>
                                                    </span>
                                                </div>
                                                <div className="w-full bg-surface border border-text-main h-4 p-0.5 shadow-[1px_1px_0px_#111]">
                                                    <motion.div
                                                        initial={{ width: 0 }}
                                                        whileInView={{
                                                            width: `${getBucketPercentage(
                                                                bucket.count,
                                                                maxBucketCount
                                                            )}%`,
                                                        }}
                                                        viewport={{ once: true }}
                                                        transition={{ duration: 0.9, delay: 0.15 + idx * 0.1 }}
                                                        className={`h-full ${barPatterns[idx % barPatterns.length]}`}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Expand Button */}
                        <div className="flex justify-center mb-10">
                            <button
                                onClick={toggleExpand}
                                className="flex items-center gap-2 px-8 py-3 border-2 border-text-main font-bold text-[10px] tracking-[0.3em] uppercase hover:bg-text-main hover:text-primary transition-all shadow-[2px_2px_0px_#111]"
                            >
                                <span>{expanded ? 'Fold Detailed Record' : 'Unfold Detailed Record'}</span>
                                {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                        </div>

                        {/* Expanded Content */}
                        <AnimatePresence>
                            {expanded && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="overflow-hidden"
                                >
                                    {detailsLoading ? (
                                        <div className="flex justify-center py-12 font-serif italic text-xl">
                                            Retrieving archival data...
                                        </div>
                                    ) : (
                                        <div className="border border-text-main bg-surface p-6 md:p-10 shadow-[8px_8px_0px_#111] mb-4 space-y-12">
                                            {/* Top Grid: Rating Progression & Heatmap */}
                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-14">
                                                {/* Rating Progression Chart */}
                                                <div>
                                                    <div className="flex items-center gap-3 mb-6 border-b-2 border-text-main pb-3">
                                                        <TrendingUp className="w-5 h-5" />
                                                        <h3 className="text-xs font-black tracking-[0.2em] uppercase">
                                                            Rating Trajectory
                                                        </h3>
                                                    </div>
                                                    {chartData.length > 0 ? (
                                                        <div className="h-56 w-full border-2 border-text-main p-3 bg-primary shadow-[2px_2px_0px_rgba(0,0,0,0.1)]">
                                                            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                                                                <LineChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                                                                    <CartesianGrid strokeDasharray="3 3" stroke="#11111125" />
                                                                    <XAxis
                                                                        dataKey="index"
                                                                        tick={{ fontSize: 10, fill: '#111111', fontWeight: 700 }}
                                                                        stroke="#111111"
                                                                    />
                                                                    <YAxis
                                                                        tick={{ fontSize: 10, fill: '#111111', fontWeight: 700 }}
                                                                        stroke="#111111"
                                                                        domain={['auto', 'auto']}
                                                                    />
                                                                    <Tooltip
                                                                        contentStyle={{
                                                                            backgroundColor: '#ffffff',
                                                                            border: '2px solid #111111',
                                                                            borderRadius: '0px',
                                                                            fontSize: '11px',
                                                                            fontWeight: 700,
                                                                        }}
                                                                        formatter={(value) => [`Rating: ${value ?? ''}`, 'Standing']}
                                                                        labelFormatter={(_, payload) => {
                                                                            const entry = payload?.[0]?.payload;
                                                                            return entry
                                                                                ? `${entry.contestName} (Rank #${entry.rank})`
                                                                                : '';
                                                                        }}
                                                                    />
                                                                    <Line
                                                                        type="monotone"
                                                                        dataKey="rating"
                                                                        stroke="#111111"
                                                                        strokeWidth={2.5}
                                                                        dot={{ r: 3.5, fill: '#111111', stroke: '#ffffff', strokeWidth: 1.5 }}
                                                                        activeDot={{ r: 5, fill: '#111111' }}
                                                                    />
                                                                </LineChart>
                                                            </ResponsiveContainer>
                                                        </div>
                                                    ) : (
                                                        <p className="font-serif italic text-sm">
                                                            No rated contests recorded yet.
                                                        </p>
                                                    )}
                                                </div>

                                                {/* Heatmap */}
                                                <div>
                                                    <div className="flex items-center gap-3 mb-6 border-b-2 border-text-main pb-3">
                                                        <Calendar className="w-5 h-5" />
                                                        <h3 className="text-xs font-black tracking-[0.2em] uppercase">
                                                            Chronological Heatmap
                                                        </h3>
                                                    </div>
                                                    <div className="overflow-x-auto border-2 border-text-main p-4 bg-primary shadow-[2px_2px_0px_rgba(0,0,0,0.1)]">
                                                        {renderHeatmap()}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Top Algorithmic Tags */}
                                            {stats.top_tags && stats.top_tags.length > 0 && (
                                                <div>
                                                    <div className="flex items-center gap-3 mb-6 border-b-2 border-text-main pb-3">
                                                        <Tag className="w-5 h-5" />
                                                        <h3 className="text-xs font-black tracking-[0.2em] uppercase">
                                                            Primary Disciplines
                                                        </h3>
                                                    </div>
                                                    <div className="flex flex-wrap gap-3">
                                                        {stats.top_tags.map((item) => (
                                                            <div
                                                                key={item.tag}
                                                                className="flex items-center gap-2 border border-text-main bg-primary px-3 py-1.5 shadow-[2px_2px_0px_#111]"
                                                            >
                                                                <span className="text-[10px] font-bold uppercase tracking-[0.15em]">
                                                                    {item.tag}
                                                                </span>
                                                                <span className="font-serif font-black text-sm border-l border-text-main pl-2">
                                                                    {item.count}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Contest Ledger */}
                                            {stats.rating_history && stats.rating_history.length > 0 && (
                                                <div>
                                                    <div className="flex items-center gap-3 mb-6 border-b-2 border-text-main pb-3">
                                                        <Award className="w-5 h-5" />
                                                        <h3 className="text-xs font-black tracking-[0.2em] uppercase">
                                                            Recent Contest Ledger
                                                        </h3>
                                                    </div>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        {[...stats.rating_history]
                                                            .reverse()
                                                            .slice(0, 4)
                                                            .map((contest) => {
                                                                const delta = contest.newRating - contest.oldRating;
                                                                const deltaStr = delta >= 0 ? `+${delta}` : `${delta}`;
                                                                return (
                                                                    <a
                                                                        key={contest.contestId}
                                                                        href={`https://codeforces.com/contest/${contest.contestId}`}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="flex flex-col p-4 border border-text-main bg-primary hover:bg-text-main hover:text-primary transition-colors group"
                                                                    >
                                                                        <span className="font-serif font-bold text-base leading-snug mb-3 line-clamp-1">
                                                                            {contest.contestName}
                                                                        </span>
                                                                        <div className="mt-auto border-t border-current/30 pt-3 flex items-center justify-between text-[10px] font-bold tracking-widest uppercase">
                                                                            <span>Rank #{contest.rank}</span>
                                                                            <span>
                                                                                {contest.newRating} ({deltaStr})
                                                                            </span>
                                                                        </div>
                                                                    </a>
                                                                );
                                                            })}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Recent Accepted Submissions */}
                                            <div>
                                                <div className="flex items-center gap-3 mb-6 border-b-2 border-text-main pb-3">
                                                    <Terminal className="w-5 h-5" />
                                                    <h3 className="text-xs font-black tracking-[0.2em] uppercase">
                                                        Recent Accepted Dispatches
                                                    </h3>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {recentSubs.slice(0, 6).map((sub) => (
                                                        <a
                                                            key={sub.id}
                                                            href={`https://codeforces.com/contest/${sub.contestId}/problem/${sub.index}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="flex flex-col p-4 border border-text-main bg-primary hover:bg-text-main hover:text-primary transition-colors group"
                                                        >
                                                            <div className="flex items-start justify-between gap-3 mb-4">
                                                                <span className="font-serif font-bold text-lg leading-tight uppercase truncate">
                                                                    {sub.index}. {sub.name}
                                                                </span>
                                                                {sub.rating && (
                                                                    <span className="text-[10px] font-bold tracking-widest uppercase border border-current px-2 py-0.5 shrink-0">
                                                                        {sub.rating}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="mt-auto border-t border-current/30 pt-3 flex items-center justify-between">
                                                                <span className="text-[10px] font-bold uppercase tracking-widest border border-current px-2 py-0.5">
                                                                    AC · {sub.language?.split(' ')[0] || 'C++'}
                                                                </span>
                                                                <span className="text-[10px] font-bold tracking-widest uppercase flex items-center gap-1">
                                                                    <Clock className="w-3 h-3" />
                                                                    {new Date(sub.timestamp * 1000).toLocaleDateString()}
                                                                </span>
                                                            </div>
                                                        </a>
                                                    ))}
                                                    {recentSubs.length === 0 && (
                                                        <p className="font-serif italic py-4 col-span-full text-center">
                                                            No recent accepted submissions chronicled.
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                )}
            </div>
        </section>
    );
}
