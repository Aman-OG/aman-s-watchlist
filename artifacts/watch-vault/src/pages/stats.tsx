import React from "react";
import { useStats } from "@/hooks/useStats";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, AreaChart, Area
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  BarChart3, TrendingUp, Film, Star, Clock, Calendar, Globe, 
  Languages, Eye, Users, Clapperboard, Tag, Trophy
} from "lucide-react";

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

export default function Stats() {
  const stats = useStats();

  if (stats.isLoading) {
    return (
      <div className="container mx-auto px-4 py-12">
        <div className="mb-12">
          <h1 className="text-4xl font-black mb-4 flex items-center gap-4">
            <BarChart3 className="w-10 h-10 text-primary animate-pulse" />
            Vault Analytics
          </h1>
          <p className="text-muted-foreground text-lg">
            Analyzing your vault and fetching detailed statistics...
          </p>
        </div>
        
        <Card className="bg-card/50 border-border/50 shadow-lg">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Loading detailed statistics</span>
                <span className="text-sm text-muted-foreground">{stats.progress}%</span>
              </div>
              <Progress value={stats.progress} className="h-2" />
              <p className="text-xs text-muted-foreground">
                Fetching runtime, cast, directors, and metadata from TMDB...
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const formatWatchTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    const weeks = Math.floor(days / 7);
    const months = Math.floor(days / 30);
    const years = Math.floor(days / 365);
    
    if (years > 0) return `${years}y ${Math.floor((days % 365) / 30)}m`;
    if (months > 0) return `${months}mo ${days % 30}d`;
    if (weeks > 0) return `${weeks}w ${days % 7}d`;
    if (days > 0) return `${days}d ${hours % 24}h`;
    return `${hours}h ${minutes % 60}m`;
  };

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mb-12">
        <h1 className="text-4xl font-black mb-4 flex items-center gap-4">
          <BarChart3 className="w-10 h-10 text-primary" />
          Vault Analytics
        </h1>
        <p className="text-muted-foreground text-lg">
          Deep insights into your watching habits and curated collection
        </p>
      </div>

      {/* Top Level KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card className="bg-gradient-to-br from-chart-1/20 to-chart-1/5 border-chart-1/50 shadow-lg">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Items</CardTitle>
            <Film className="w-5 h-5 text-chart-1" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black">{stats.totalItems}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.totalMovies} Movies · {stats.totalSeries} Series · {stats.totalAnime} Anime
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-ring/20 to-ring/5 border-ring/50 shadow-lg">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Watch Time</CardTitle>
            <Clock className="w-5 h-5 text-ring" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black text-ring">{formatWatchTime(stats.totalWatchTimeMinutes)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {Math.round(stats.totalWatchTimeHours).toLocaleString()} hours · {stats.totalWatchTimeDays.toFixed(1)} days
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-chart-3/20 to-chart-3/5 border-chart-3/50 shadow-lg">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Average Rating</CardTitle>
            <Star className="w-5 h-5 text-chart-3 fill-chart-3" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black text-chart-3">{stats.avgRating.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.completionRate.toFixed(0)}% completion rate
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-chart-4/20 to-chart-4/5 border-chart-4/50 shadow-lg">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Visits</CardTitle>
            <Eye className="w-5 h-5 text-chart-4" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-black text-chart-4">{stats.visitCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Times you've checked your vault</p>
          </CardContent>
        </Card>
      </div>

      {/* Content Type & Decades */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <Card className="bg-card/50 border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Film className="w-5 h-5" />
              What You Watch
            </CardTitle>
            <CardDescription>By content type</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.typeBreakdown}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="count"
                  nameKey="type"
                  stroke="none"
                  label={({ type, percentage }) => `${type} ${percentage.toFixed(0)}%`}
                >
                  {stats.typeBreakdown.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Across the Decades
            </CardTitle>
            <CardDescription>Films by era</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.decadeBreakdown} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="decade" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <RechartsTooltip
                  cursor={{ fill: "hsl(var(--accent))" }}
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    borderColor: "hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Bar dataKey="count" fill="hsl(var(--chart-2))" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Genres, Countries, Languages */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        <Card className="bg-card/50 border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Tag className="w-5 h-5" />
              Top Genres
            </CardTitle>
            <CardDescription>Most watched</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[400px] overflow-y-auto space-y-3">
            {stats.genreBreakdown.slice(0, 15).map((genre, idx) => (
              <div key={genre.genre} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{genre.genre}</span>
                  <span className="text-muted-foreground">{genre.count}</span>
                </div>
                <Progress value={genre.percentage} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="w-5 h-5" />
              Countries
            </CardTitle>
            <CardDescription>Production origins</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[400px] overflow-y-auto space-y-3">
            {stats.countryBreakdown.slice(0, 15).map((country) => (
              <div key={country.country} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{country.country}</span>
                  <span className="text-muted-foreground">{country.count}</span>
                </div>
                <Progress value={country.percentage} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Languages className="w-5 h-5" />
              Languages
            </CardTitle>
            <CardDescription>Spoken languages</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[400px] overflow-y-auto space-y-3">
            {stats.languageBreakdown.slice(0, 15).map((language) => (
              <div key={language.language} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{language.language}</span>
                  <span className="text-muted-foreground">{language.count}</span>
                </div>
                <Progress value={language.percentage} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Cast & Directors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <Card className="bg-card/50 border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Cast You Watch Most
            </CardTitle>
            <CardDescription>Ranked by films you've watched</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {stats.topCast.slice(0, 12).map((actor) => (
                <div key={actor.id} className="flex flex-col items-center text-center space-y-2">
                  <Avatar className="w-16 h-16 border-2 border-border">
                    <AvatarImage 
                      src={actor.profile_path ? `https://image.tmdb.org/t/p/w185${actor.profile_path}` : undefined} 
                      alt={actor.name}
                    />
                    <AvatarFallback>{actor.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium line-clamp-2">{actor.name}</p>
                    <Badge variant="secondary" className="text-xs mt-1">
                      {actor.count} {actor.count === 1 ? 'film' : 'films'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clapperboard className="w-5 h-5" />
              Directors You Watch Most
            </CardTitle>
            <CardDescription>Ranked by films you've watched</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {stats.topDirectors.slice(0, 12).map((director) => (
                <div key={director.id} className="flex flex-col items-center text-center space-y-2">
                  <Avatar className="w-16 h-16 border-2 border-border">
                    <AvatarImage 
                      src={director.profile_path ? `https://image.tmdb.org/t/p/w185${director.profile_path}` : undefined} 
                      alt={director.name}
                    />
                    <AvatarFallback>{director.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium line-clamp-2">{director.name}</p>
                    <Badge variant="secondary" className="text-xs mt-1">
                      {director.count} {director.count === 1 ? 'film' : 'films'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Keywords/Themes */}
      <Card className="bg-card/50 border-border/50 shadow-lg mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="w-5 h-5" />
            Your Taste Fingerprint
          </CardTitle>
          <CardDescription>The themes that recur across what you watch</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {stats.topKeywords.slice(0, 30).map((keyword) => (
              <Badge 
                key={keyword.keyword} 
                variant="outline" 
                className="text-sm py-1 px-3"
              >
                {keyword.keyword} <span className="ml-1 text-xs text-muted-foreground">×{keyword.count}</span>
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Top Rated */}
      <Card className="bg-card/50 border-border/50 shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="w-5 h-5" />
            Your Top Rated
          </CardTitle>
          <CardDescription>Highest scores you've given</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {stats.topRated.slice(0, 10).map((item) => (
              <div key={item.id} className="group cursor-pointer">
                <div className="relative aspect-[2/3] rounded-lg overflow-hidden mb-2 shadow-md">
                  <img 
                    src={item.poster} 
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                  />
                  <div className="absolute top-2 right-2 bg-black/80 text-ring px-2 py-1 rounded-md flex items-center gap-1">
                    <Star className="w-3 h-3 fill-ring" />
                    <span className="text-xs font-bold">{item.rating}</span>
                  </div>
                </div>
                <p className="text-sm font-medium line-clamp-2">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.year}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
