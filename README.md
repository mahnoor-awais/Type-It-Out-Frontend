# Type-It-Out — Frontend

**A social article-writing platform built with Angular.**

Type-It-Out is a full-stack web application designed around writing, reading, and sharing articles. It provides a space where users can publish their thoughts, interact with other writers, and discover content through a personalized article feed.

The frontend is built with Angular and TypeScript, while the backend is powered by ASP.NET Core Web API.

## Overview

Type-It-Out brings together the core features of an article publishing platform and a social application. Users can create accounts, publish articles, explore content, interact with writers, and manage their profiles.

The application focuses on providing a clean, responsive, and consistent user experience while integrating with a dedicated backend API for data management and authentication.

## Features

### Authentication
- User registration and login.
- Automatic authentication after successful registration.
- JWT-based authentication.
- Protected application routes.
- Automatic handling of expired authentication sessions.
- Secure access to authenticated features through backend authorization.

### Article Management
- Browse the article feed.
- Search for articles.
- Read individual articles.
- Create and publish articles.
- Edit and delete your own articles.
- View articles written by a particular user.

### Social Interaction
- Like and unlike articles.
- View article likes.
- Add comments to articles.
- Delete your own comments.
- Follow and unfollow other users.
- Explore articles published by followed users through the Following feed.

### User Profiles
- View public user profiles.
- Update personal profile information.
- View followers and following lists.
- Browse a user's published articles.
- Access personal article collections, including My Articles and Liked Articles.

### User Interface
- Shared application layout with navbar and sidebar navigation.
- Consistent visual styling across application screens.
- Reusable UI components.
- Loading indicators for API operations.
- Responsive navigation and page layouts.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend Framework | Angular |
| Programming Language | TypeScript |
| Styling | Tailwind CSS |
| API Communication | Angular HttpClient |
| Authentication | JSON Web Tokens (JWT) |
| Routing | Angular Router |
| State and Async Operations | RxJS |
| Icons | Font Awesome |
| Backend | ASP.NET Core Web API |
| Database | Microsoft SQL Server |
| ORM | Entity Framework Core |

## Application Architecture

The frontend follows Angular's component-based architecture, with application functionality organized into features, shared UI elements, and reusable services.

**Components** are responsible for presenting the interface and handling user interactions.

**Services** manage reusable application logic and communication with the backend API. This keeps API-related operations separate from the presentation layer.

**Dependency Injection** allows Angular services to be provided to components and other parts of the application without manually managing their instances.

**Angular Router** manages navigation between application pages and supports protected routes for authenticated users.

**HTTP Interceptors** provide a centralized way to process outgoing HTTP requests. The authentication interceptor attaches the user's JWT to requests that require authentication.

**Route Guards** control access to protected application routes based on the user's authentication state.

This separation makes the application easier to maintain, extend, and understand.

## Authentication Flow

Type-It-Out uses JWT-based authentication.

When a user registers or logs in successfully, the backend generates an authentication token. The frontend stores the token in session storage and uses it when communicating with protected API endpoints.

The application checks token validity and expiration when determining whether the user can access protected routes. The authentication interceptor attaches the token to outgoing API requests, while the backend validates it before allowing access to protected operations.

This approach connects frontend authentication with backend authorization.

## Backend Integration

The frontend communicates with a separate ASP.NET Core Web API responsible for application data and business operations.

The backend handles:
- User registration and authentication.
- Article creation and management.
- Likes and comments.
- User relationships and following.
- Profile management.
- Database operations and authorization.

Microsoft SQL Server is used for persistent data storage, with Entity Framework Core managing database interactions.

The frontend and backend work together through RESTful API endpoints, allowing the user interface to retrieve and update application data without directly interacting with the database.

## Project Scope

Type-It-Out was developed as a full-stack learning and development project, bringing together frontend development, backend API development, database design, authentication, and application integration.

The project demonstrates the implementation of a complete application workflow, from user authentication and data management to social interaction and frontend presentation.

## Current Limitations

- Profile images are supported through image URLs; direct image-file uploads are not implemented.
- Account deletion is not currently supported.
- Username-based profile navigation depends on the frontend being able to resolve the corresponding user ID from available application data.

## Future Possibilities

Potential areas for further development include:
- Article categories and tagging.
- Pagination and improved content discovery.
- Profile image uploads.
- Account management and deletion.
- Additional content discovery and personalization features.

## Project

**Type-It-Out** is developed as a full-stack web application using Angular, ASP.NET Core Web API, and Microsoft SQL Server.

*Built with a focus on learning, practical implementation, and bringing ideas to life.*
