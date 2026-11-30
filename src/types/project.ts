export interface Project {
  slug: string;
  title: string;
  summary: string;
  context: string;
  approach: string;
  deliverable: string;
  technologies: string[];
  category: string;
  difficulty: string;
  year: number;
  services: string[];
  coverImage: string;
  coverAlt: string;
  githubRepositories: { label: string; url: string }[];
}
