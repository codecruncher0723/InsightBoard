import { Client, Project } from "../../../models";
import { AppError } from "../../errors";
import type { CreateProjectInput, UpdateProjectInput } from "./schema";

export async function createProject(
  organizationId: string,
  input: CreateProjectInput
) {
  // The client must belong to the same organization
  const clientExists = await Client.exists({
    _id: input.clientId,
    organizationId
  });

  if (!clientExists) {
    throw new AppError(404, "Client not found");
  }

  return Project.create({
    organizationId,
    clientId: input.clientId,
    name: input.name,
    status: input.status
  });
}

export async function getProjects(
  organizationId: string,
  page: number,
  limit: number
) {
  const filter = { organizationId };

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .populate("clientId", "name email")
      .sort({ _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),

    Project.countDocuments(filter)
  ]);

  return {
    projects,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

export async function getProjectById(
  organizationId: string,
  projectId: string
) {
  const project = await Project.findOne({
    _id: projectId,
    organizationId
  }).populate("clientId", "name email");

  if (!project) {
    throw new AppError(404, "Project not found");
  }

  return project;
}

export async function updateProject(
  organizationId: string,
  projectId: string,
  input: UpdateProjectInput
) {
  const project = await Project.findOneAndUpdate(
    { _id: projectId, organizationId },
    input,
    { new: true, runValidators: true }
  ).populate("clientId", "name email");

  if (!project) {
    throw new AppError(404, "Project not found");
  }

  return project;
}

export async function deleteProject(
  organizationId: string,
  projectId: string
) {
  const project = await Project.findOneAndDelete({
    _id: projectId,
    organizationId
  });

  if (!project) {
    throw new AppError(404, "Project not found");
  }
}