import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { preventEnterSubmit } from "@/utils/formHelpers";
import { youtubeId, youtubeThumbnail } from "./storyRules";

interface StoryVideoFieldProps {
  value: string;
  onChange: (value: string) => void;
  error?: { message: string };
}

/** One YouTube link for the product story, with the video's thumbnail once the link is valid. */
export default function StoryVideoField({ value, onChange, error }: StoryVideoFieldProps) {
  const id = youtubeId(value);
  return (
    <div>
      <Label htmlFor="story_video_url">Product story video (YouTube link)</Label>
      <Input
        id="story_video_url"
        type="url"
        inputMode="url"
        value={value}
        error={!!error}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={preventEnterSubmit}
        placeholder="https://youtu.be/…"
      />
      {error ? (
        <p className="mt-1 text-xs text-error-500">{error.message}</p>
      ) : (
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Optional. A youtube.com, youtu.be or Shorts link. The app opens it in YouTube.
        </p>
      )}
      {id && (
        <a
          href={`https://www.youtube.com/watch?v=${id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="relative mt-3 block aspect-video w-full max-w-xs overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800"
          title="Open the video on YouTube"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={youtubeThumbnail(id)} alt="Video thumbnail" className="h-full w-full object-cover" />
          <span
            aria-hidden
            className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-xl text-white"
          >
            ▶
          </span>
        </a>
      )}
    </div>
  );
}
